import { RekognitionClient, DetectLabelsCommand, DetectFacesCommand } from '@aws-sdk/client-rekognition';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { blurFaces } from './blur';

const rekognition = new RekognitionClient({});
const bedrock = new BedrockRuntimeClient({});
const s3 = new S3Client({});

type Category = 'bache' | 'basura' | 'luminaria' | 'agua' | 'inundada' | 'arbol' | 'otro';
type Urgency = 'baja' | 'media' | 'alta';

type Analysis = {
  category: Category;
  urgency: Urgency;
  description: string;
  labels: string[];
  faces: number;
  blurred: boolean;
  source: 'bedrock' | 'rekognition';
};

// Etiquetas de Rekognition (en inglés) que apuntan a cada categoría
const RULES: { category: Category; words: string[] }[] = [
  { category: 'bache', words: ['pothole', 'hole', 'asphalt', 'road', 'tarmac', 'crack', 'puddle', 'gravel', 'dirt road'] },
  { category: 'basura', words: ['trash', 'garbage', 'litter', 'waste', 'rubbish', 'plastic bag', 'bottle', 'dump'] },
  { category: 'luminaria', words: ['street light', 'lamp post', 'light pole', 'lamp', 'utility pole'] },
  { category: 'inundada', words: ['flood', 'flooding', 'water', 'puddle', 'rain', 'standing water', 'drainage', 'ditch'] },
  { category: 'agua', words: ['leak', 'pipe', 'hydrant', 'fountain', 'spray', 'sewer', 'plumbing'] },
  { category: 'arbol', words: ['tree', 'branch', 'tree trunk', 'log', 'plant'] },
];

// Etiquetas que deciden solas, antes de contar coincidencias
// (una calle inundada también trae "Road" y "Tarmac", y empataba con bache)
const STRONG: { category: Category; words: string[] }[] = [
  { category: 'inundada', words: ['flood'] },
  { category: 'bache', words: ['pothole'] },
  { category: 'agua', words: ['leak', 'hydrant'] },
];

const DESCRIPTIONS: Record<Category, string> = {
  bache: 'Bache en la calzada. Puede dañar vehículos y causar caídas.',
  basura: 'Basura acumulada en la vía pública.',
  luminaria: 'Problema con el alumbrado público.',
  agua: 'Pérdida de agua: un caño roto o una fuga en la vía pública.',
  inundada: 'Calle inundada o con agua estancada después de la lluvia.',
  arbol: 'Árbol o ramas caídas que obstruyen el paso.',
  otro: 'Problema en la vía pública.',
};

const URGENCY_BY_CATEGORY: Record<Category, Urgency> = {
  bache: 'media', basura: 'baja', luminaria: 'media', agua: 'alta', inundada: 'media', arbol: 'alta', otro: 'baja',
};

function byRules(labels: string[]): Pick<Analysis, 'category' | 'urgency' | 'description'> {
  const lower = labels.map((l) => l.toLowerCase());
  const strong = STRONG.find((r) => lower.some((l) => r.words.some((w) => l.includes(w))));
  if (strong) {
    return { category: strong.category, urgency: URGENCY_BY_CATEGORY[strong.category], description: DESCRIPTIONS[strong.category] };
  }
  let best: { category: Category; score: number } = { category: 'otro', score: 0 };
  for (const rule of RULES) {
    const score = lower.filter((l) => rule.words.some((w) => l.includes(w))).length;
    if (score > best.score) best = { category: rule.category, score };
  }
  return {
    category: best.category,
    urgency: URGENCY_BY_CATEGORY[best.category],
    description: DESCRIPTIONS[best.category],
  };
}

async function byBedrock(image: Uint8Array, labels: string[]) {
  const prompt = `Sos el asistente de "Pozo", una app donde vecinos reportan problemas de la vía pública.
Mirá la foto. Rekognition detectó: ${labels.join(', ') || 'nada claro'}.
Respondé SOLO un JSON con este formato, sin texto extra:
{"category":"bache|basura|luminaria|agua|inundada|arbol|otro","urgency":"baja|media|alta","description":"una oración en español rioplatense, concreta, de hasta 20 palabras"}
"agua" es un caño roto o una fuga; "inundada" es agua de lluvia estancada en la calle.
Urgencia alta si hay riesgo para personas o vehículos.`;

  const res = await bedrock.send(
    new ConverseCommand({
      modelId: process.env.MODEL_ID,
      messages: [{ role: 'user', content: [{ image: { format: 'jpeg', source: { bytes: image } } }, { text: prompt }] }],
      inferenceConfig: { maxTokens: 200, temperature: 0.2 },
    }),
  );
  const text = res.output?.message?.content?.find((c) => 'text' in c)?.text ?? '';
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  const categories: Category[] = ['bache', 'basura', 'luminaria', 'agua', 'inundada', 'arbol', 'otro'];
  const urgencies: Urgency[] = ['baja', 'media', 'alta'];
  if (!categories.includes(json.category) || !urgencies.includes(json.urgency)) throw new Error('Respuesta inválida');
  return { category: json.category as Category, urgency: json.urgency as Urgency, description: String(json.description) };
}

export const handler = async (event: { arguments: { photoKey: string } }): Promise<Analysis> => {
  const { photoKey } = event.arguments;
  if (!photoKey.startsWith('reportes/')) throw new Error('Ruta de foto inválida');
  const Bucket = process.env.FOTOS_BUCKET!;
  const S3Object = { Bucket, Name: photoKey };

  const [labelsRes, facesRes] = await Promise.all([
    rekognition.send(new DetectLabelsCommand({ Image: { S3Object }, MaxLabels: 15, MinConfidence: 70 })),
    rekognition.send(new DetectFacesCommand({ Image: { S3Object } })),
  ]);
  const labels = (labelsRes.Labels ?? []).map((l) => l.Name!).filter(Boolean);
  const boxes = (facesRes.FaceDetails ?? []).filter((f) => (f.Confidence ?? 0) >= 70).map((f) => f.BoundingBox ?? {});
  const faces = boxes.length;

  const obj = await s3.send(new GetObjectCommand({ Bucket, Key: photoKey }));
  let image = await obj.Body!.transformToByteArray();

  // Privacidad de terceros: si hay caras, se tapan y se pisa la foto en S3 (el original no queda guardado)
  let blurred = false;
  if (faces > 0) {
    try {
      const safe = await blurFaces(image, boxes);
      await s3.send(new PutObjectCommand({ Bucket, Key: photoKey, Body: safe, ContentType: 'image/jpeg' }));
      image = new Uint8Array(safe);
      blurred = true;
    } catch (e) {
      console.error('No se pudieron difuminar las caras', e);
    }
  }

  try {
    return { ...(await byBedrock(image, labels)), labels, faces, blurred, source: 'bedrock' };
  } catch (e) {
    // Sin cuota de Bedrock (o si falla), las reglas sobre las etiquetas de Rekognition alcanzan para proponer algo
    console.warn('Bedrock no disponible, uso reglas', e instanceof Error ? e.message : e);
    return { ...byRules(labels), labels, faces, blurred, source: 'rekognition' };
  }
};

#!/usr/bin/env bash
# Sube dist/ a Amplify Hosting (deploy manual). Uso: npm run build && bash scripts/deploy-front.sh
set -e
APP=d1ct4cm9272i77; BR=main; REG=us-east-2
AWS="${AWS_CLI:-aws}"
rm -f deploy.zip
python -c "
import zipfile,os
z=zipfile.ZipFile('deploy.zip','w',zipfile.ZIP_DEFLATED)
for r,_,fs in os.walk('dist'):
  for f in fs:
    p=os.path.join(r,f); z.write(p,os.path.relpath(p,'dist').replace(os.sep,'/'))"
J=$("$AWS" amplify create-deployment --app-id $APP --branch-name $BR --region $REG --output json)
URL=$(echo "$J" | python -c "import sys,json;print(json.load(sys.stdin)['zipUploadUrl'])")
JID=$(echo "$J" | python -c "import sys,json;print(json.load(sys.stdin)['jobId'])")
curl -s -f -o /dev/null -X PUT -H "Content-Type: application/zip" --data-binary @deploy.zip "$URL"
"$AWS" amplify start-deployment --app-id $APP --branch-name $BR --job-id $JID --region $REG >/dev/null
for i in $(seq 1 30); do
  S=$("$AWS" amplify get-job --app-id $APP --branch-name $BR --job-id $JID --region $REG --query job.summary.status --output text)
  [ "$S" != PENDING ] && [ "$S" != RUNNING ] && break; sleep 5
done
echo "Deploy $JID: $S"

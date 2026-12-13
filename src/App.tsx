import { Authenticator } from '@aws-amplify/ui-react'

export default function App() {
  return (
    <Authenticator>
      {({ signOut, user }) => (
        <main className="home">
          <h1>Pozo</h1>
          <p>Del pozo al arreglo, con una foto.</p>
          <p className="muted">Sesión iniciada como {user?.signInDetails?.loginId}</p>
          <button onClick={signOut}>Cerrar sesión</button>
        </main>
      )}
    </Authenticator>
  )
}

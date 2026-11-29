import { requireArtisan } from '@/lib/auth'
import { CompanyForm } from '@/components/company-form'
import { Flash } from '@/components/ui'

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const a = await requireArtisan()
  const { e } = await searchParams
  return (
    <div className="narrow" style={{ margin: '0 auto' }}>
      <h1>Bienvenue !</h1>
      <p className="muted">Une seule fiche à remplir, puis tout le reste se fait en quelques clics.</p>
      <Flash e={e} />
      <CompanyForm a={a} back="bienvenue" />
    </div>
  )
}

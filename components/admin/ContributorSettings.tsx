'use client'

type ContributorSettingsProps = {
  contributorName: string
  contributorRole: string
  contributorUrl: string
  contributorBio: string
  contributorLinkedinUrl: string
  onContributorNameChange: (value: string) => void
  onContributorRoleChange: (value: string) => void
  onContributorUrlChange: (value: string) => void
  onContributorBioChange: (value: string) => void
  onContributorLinkedinUrlChange: (value: string) => void
}

export default function ContributorSettings(props: ContributorSettingsProps) {
  const hasAny = Boolean(
    props.contributorName ||
      props.contributorRole ||
      props.contributorUrl ||
      props.contributorBio ||
      props.contributorLinkedinUrl
  )

  const clearAll = () => {
    props.onContributorNameChange('')
    props.onContributorRoleChange('')
    props.onContributorUrlChange('')
    props.onContributorBioChange('')
    props.onContributorLinkedinUrlChange('')
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Contributor</h2>
          <p className="mt-1 text-xs text-slate-500">
            Optional expert contributor shown below the main author block. Leave name blank to hide.
          </p>
        </div>
        {hasAny && (
          <button
            type="button"
            onClick={clearAll}
            className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            Clear
          </button>
        )}
      </div>

      <div className="space-y-3">
        <label className="block text-sm font-semibold text-slate-800">
          Contributor name <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            value={props.contributorName}
            maxLength={200}
            onChange={e => props.onContributorNameChange(e.target.value)}
            placeholder="e.g. Nikolai Timofejev"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-800">
          Contributor role <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="text"
            value={props.contributorRole}
            maxLength={300}
            onChange={e => props.onContributorRoleChange(e.target.value)}
            placeholder="e.g. Head of Licensing & Regulatory Affairs, Prifinance"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-800">
          Contributor website URL <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="url"
            value={props.contributorUrl}
            maxLength={2000}
            onChange={e => props.onContributorUrlChange(e.target.value)}
            placeholder="https://example.com/author/name"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          />
        </label>

        <label className="block text-sm font-semibold text-slate-800">
          Contributor bio <span className="font-normal text-slate-500">(1–2 lines, max 300 chars)</span>
          <textarea
            rows={2}
            value={props.contributorBio}
            maxLength={300}
            onChange={e => props.onContributorBioChange(e.target.value)}
            placeholder="Short plain-text bio"
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          />
          <span className="mt-0.5 block text-right text-[11px] font-normal text-slate-400">
            {props.contributorBio.length}/300
          </span>
        </label>

        <label className="block text-sm font-semibold text-slate-800">
          Contributor LinkedIn URL <span className="font-normal text-slate-500">(optional)</span>
          <input
            type="url"
            value={props.contributorLinkedinUrl}
            maxLength={2000}
            onChange={e => props.onContributorLinkedinUrlChange(e.target.value)}
            placeholder="https://www.linkedin.com/in/..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          />
        </label>
      </div>
    </section>
  )
}

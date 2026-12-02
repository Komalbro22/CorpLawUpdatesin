import AdSlot from '@/components/AdSlot'

export default function ToolsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {children}
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 pb-10">
        <AdSlot variant="display" className="my-0" />
      </div>
    </>
  )
}

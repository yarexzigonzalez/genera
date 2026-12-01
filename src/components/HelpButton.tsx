import { useState } from 'react'
import { GUIDE } from '../lib/guide'
import { Modal } from './ui'

/** Floating "?" button that opens the how-to guide. */
export default function HelpButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="How to use Genera"
        title="How to use Genera"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-line-strong bg-surface text-xl font-bold text-accent shadow-lg shadow-black/40 hover:bg-raised focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        ?
      </button>
      {open && (
        <Modal title="How to use Genera" onClose={() => setOpen(false)}>
          <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
            <p className="text-soft">Genera helps you take over your club's accounts from outgoing officers. It takes about 30 minutes.</p>
            {GUIDE.map((section) => (
              <section key={section.id}>
                <h3 className="font-semibold text-accent">{section.title}</h3>
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-soft">
                  {section.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </Modal>
      )}
    </>
  )
}

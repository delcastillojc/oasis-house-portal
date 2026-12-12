import { useEffect, useState } from 'react'
import {
  ArrowRight, ArrowUpRight, Check, Coffee, Gem, LockKeyhole, PackageCheck,
  ShieldCheck, Shirt, Sparkles, Store, Truck, X,
} from 'lucide-react'
import { orgAppUrl } from '../lib/supabase'
import LoginDialog from '../components/auth/LoginDialog'

const STORES = [
  {
    id: 'beverage',
    name: 'Oasis House Beverage',
    short: 'Beverage',
    icon: Coffee,
    accent: '#1e6e50',
    tile: 'bg-oasis-50',
    headline: 'Sip something good',
    intro: 'Slow-brewed milk tea, single-origin coffee, cold-pressed juices and light refreshments. Mixed fresh, every day.',
    items: ['Milk tea & fruit teas', 'Coffee, hot or iced', 'Juices & refreshments'],
  },
  {
    id: 'accessories',
    name: 'Oasis House Accessories',
    short: 'Accessories',
    icon: Gem,
    accent: '#bf8f2f',
    tile: 'bg-sand-100',
    headline: 'Small details, kept well',
    intro: 'A small, curated shelf of everyday pieces — bags, jewellery and desk objects chosen for quiet, lasting style.',
    items: ['Bags & pouches', 'Jewellery & watches', 'Desk & travel objects'],
  },
  {
    id: 'clothing',
    name: 'Oasis House Clothing',
    short: 'Clothing',
    icon: Shirt,
    accent: '#b5643f',
    tile: 'bg-clay-400/10',
    headline: 'Wear the calm',
    intro: 'Relaxed apparel and modern fashion staples in soft, natural tones — made for warm days and easy evenings.',
    items: ['Everyday apparel', 'Linen & soft cotton', 'Seasonal fashion edits'],
  },
]

const NAV = [
  { id: 'stores', label: 'Stores' },
  { id: 'about', label: 'About' },
  { id: 'how', label: 'How It Works' },
]

const STEPS = [
  { n: '01', title: 'Choose a store', body: 'Pick Beverage, Accessories or Clothing. Each store has its own catalog and its own team.' },
  { n: '02', title: 'Shop the live shelf', body: 'Prices, sizes and stock come straight from that store. No copies, no stale lists.' },
  { n: '03', title: 'One house follow-through', body: 'Your order stays with its store, and the house keeps one clear view of every sale.' },
]

const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
const YEAR = new Date().getFullYear()

export default function Landing() {
  const [loginOpen, setLoginOpen] = useState(false)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    document.title = 'Oasis House · Beverage, Accessories & Clothing'
  }, [])

  function openStore(store) {
    const url = orgAppUrl(store.id)
    if (!url) {
      setNotice(`The ${store.short} store is not open yet. Its store link is not set up. Please check back soon — the rest of the house is ready for you.`)
      window.setTimeout(() => scrollToSection('stores'), 30)
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function jump(event, id) {
    event.preventDefault()
    setLoginOpen(false)
    scrollToSection(id)
  }

  return (
    <div className="min-h-screen bg-sand-50 text-oasis-950 antialiased">
      <header className="sticky top-0 z-40 border-b border-oasis-900/10 bg-sand-50/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:gap-6">
          <a href="#top" onClick={(event) => jump(event, 'top')} className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-oasis-900 text-gold-300 shadow-[0_6px_16px_-8px_rgba(6,37,28,0.9)]">
              <LeafMark className="size-5" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-serif text-[19px] font-semibold tracking-tight text-oasis-950">Oasis House</span>
              <span className="hidden text-[10.5px] uppercase tracking-[0.22em] text-oasis-700/60 sm:block">Three stores · one house</span>
            </span>
          </a>

          <nav aria-label="Storefront" className="ml-auto hidden items-center gap-1 md:flex">
            {NAV.map((link) => (
              <a
                key={link.id} href={`#${link.id}`} onClick={(event) => jump(event, link.id)}
                className="rounded-full px-3.5 py-2 text-[13.5px] font-medium text-oasis-900/70 transition-colors hover:bg-oasis-900/5 hover:text-oasis-900"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <button
            type="button" onClick={() => setLoginOpen(true)}
            className="ml-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-oasis-900/15 bg-oasis-900 px-3.5 text-[13px] font-semibold text-sand-50 transition-all hover:-translate-y-px hover:bg-oasis-800 hover:shadow-[0_10px_24px_-14px_rgba(6,37,28,0.9)] sm:px-4 md:ml-0"
          >
            <LockKeyhole className="size-3.5 text-gold-300" aria-hidden />
            <span className="hidden sm:inline">Super Admin&nbsp;</span>Login
          </button>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -left-32 -top-40 size-[32rem] rounded-full bg-oasis-200/50 blur-3xl" />
            <div className="absolute -right-24 top-10 size-[26rem] rounded-full bg-sand-200/80 blur-3xl" />
            <div className="absolute bottom-0 left-1/2 h-64 w-[46rem] -translate-x-1/2 rounded-full bg-gold-300/20 blur-3xl" />
          </div>

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pb-24 lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-oasis-900/12 bg-white/60 px-3 py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-oasis-700">
                <Sparkles className="size-3.5 text-gold-500" aria-hidden />
                One house, three storefronts
              </p>
              <h1 className="mt-5 font-serif text-[2.65rem] font-semibold leading-[1.02] tracking-[-0.02em] text-oasis-950 sm:text-[3.6rem]">
                A calmer way to
                <span className="block italic text-oasis-700">shop the everyday.</span>
              </h1>
              <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-oasis-900/70 sm:text-base">
                Drinks, small treasures and easy clothing — gathered under one roof and kept to one warm standard.
                Step into the store that fits your day.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button" onClick={() => scrollToSection('stores')}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-oasis-900 px-6 text-sm font-semibold text-sand-50 transition-all hover:-translate-y-px hover:bg-oasis-800 hover:shadow-[0_16px_34px_-20px_rgba(6,37,28,0.95)]"
                >
                  Explore the stores
                  <ArrowRight className="size-4" aria-hidden />
                </button>
                <a
                  href="#about" onClick={(event) => jump(event, 'about')}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-oasis-900/20 px-6 text-sm font-semibold text-oasis-900 transition-colors hover:border-oasis-900/40 hover:bg-white/60"
                >
                  About Oasis House
                </a>
              </div>

              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-oasis-900/10 pt-6">
                {[['3', 'specialist stores'], ['1', 'shared standard'], ['Live', 'stock & prices']].map(([value, label]) => (
                  <div key={label}>
                    <dt className="font-serif text-2xl font-semibold text-oasis-900">{value}</dt>
                    <dd className="mt-0.5 text-[11.5px] uppercase tracking-[0.12em] text-oasis-900/50">{label}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative">
              <div aria-hidden className="absolute -inset-3 rounded-[2.4rem] border border-oasis-900/10 bg-white/35" />
              <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-oasis-800 via-oasis-900 to-oasis-950 p-6 text-sand-100 shadow-[0_36px_80px_-46px_rgba(6,37,28,0.95)] sm:p-8">
                <div aria-hidden className="pointer-events-none absolute -right-14 -top-16 size-56 rounded-full bg-gold-400/25 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute -bottom-16 -left-10 size-48 rounded-full bg-oasis-400/25 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-[0.07] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:16px_16px]" />

                <div className="relative">
                  <p className="text-[10.5px] uppercase tracking-[0.3em] text-sand-200/65">The house collection</p>
                  <p className="mt-2.5 max-w-[16rem] font-serif text-[28px] leading-tight text-sand-50">
                    Three doors, one warm welcome.
                  </p>

                  <ul className="mt-8 space-y-2.5">
                    {STORES.map((store) => {
                      const Icon = store.icon
                      return (
                        <li key={store.id}>
                          <button
                            type="button" onClick={() => openStore(store)}
                            className="group flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-left transition-colors hover:border-white/25 hover:bg-white/12"
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sand-50/10 text-gold-300">
                              <Icon className="size-4" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-semibold text-sand-50">{store.name}</span>
                              <span className="block truncate text-[11.5px] text-sand-200/60">{store.headline}</span>
                            </span>
                            <ArrowUpRight className="size-4 shrink-0 text-sand-200/40 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold-300" aria-hidden />
                          </button>
                        </li>
                      )
                    })}
                  </ul>

                  <p className="mt-7 flex items-center gap-2 border-t border-white/10 pt-5 text-[11.5px] text-sand-200/55">
                    <ShieldCheck className="size-3.5 text-oasis-300" aria-hidden />
                    Separate catalogs · one house standard
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="stores" className="scroll-mt-20 border-t border-oasis-900/10 bg-white/45">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div className="max-w-xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-clay-500">Choose where to shop</p>
                <h2 className="mt-2 font-serif text-[2rem] leading-tight text-oasis-950 sm:text-[2.5rem]">Three storefronts, open for you</h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-oasis-900/60">
                Every store keeps its own shelves and its own people. Start with the one that suits the moment.
              </p>
            </div>

            {notice && (
              <div role="status" aria-live="polite" className="mt-7 flex items-start gap-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 px-4 py-3.5 text-[13px] leading-relaxed text-oasis-900">
                <Store className="mt-0.5 size-4 shrink-0 text-gold-500" aria-hidden />
                <p className="flex-1">{notice}</p>
                <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice" className="rounded-full p-1 text-oasis-900/50 hover:bg-oasis-900/5 hover:text-oasis-900">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            )}

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {STORES.map((store) => (
                <StoreCard key={store.id} store={store} onMissing={openStore} />
              ))}
            </div>
            <p className="mt-5 text-[12px] text-oasis-900/45">Each button opens that store in a new tab. No account is needed to browse.</p>
          </div>
        </section>

        <section id="how" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
            <div className="relative overflow-hidden rounded-[2rem] bg-oasis-950 px-6 py-12 text-sand-100 sm:px-10 lg:px-12">
              <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-gold-400/15 blur-3xl" />
              <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 size-64 rounded-full bg-oasis-600/25 blur-3xl" />
              <div className="relative">
                <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-300">How it works</p>
                <h2 className="mt-2 max-w-lg font-serif text-[2rem] leading-tight text-sand-50 sm:text-[2.4rem]">
                  From the shelf to your hand, without the runaround.
                </h2>
                <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
                  {STEPS.map((step) => (
                    <li key={step.n} className="border-t border-white/15 pt-5">
                      <span className="font-serif text-[13px] tracking-[0.16em] text-gold-300">{step.n}</span>
                      <h3 className="mt-2 font-serif text-xl text-sand-50">{step.title}</h3>
                      <p className="mt-2 text-[13.5px] leading-relaxed text-sand-200/65">{step.body}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-20 border-y border-oasis-900/10 bg-sand-100/70">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-clay-500">About Oasis House</p>
              <h2 className="mt-2 font-serif text-[2rem] leading-tight text-oasis-950 sm:text-[2.5rem]">
                A small house with a long view.
              </h2>
              <p className="mt-4 max-w-md text-[13px] leading-relaxed text-oasis-900/55">
                Oasis House began as one counter and a simple idea: good things should feel calm, close and cared for.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                {['Drinks & daily comfort', 'Curated accessories', 'Relaxed clothing'].map((tag) => (
                  <span key={tag} className="rounded-full border border-oasis-900/12 bg-white/70 px-3 py-1.5 text-[12px] text-oasis-900/70">{tag}</span>
                ))}
              </div>
            </div>
            <div className="space-y-5 text-[14.5px] leading-relaxed text-oasis-900/75">
              <p>
                Oasis House is a family of three retail organizations. Beverage serves the everyday cup.
                Accessories adds the small finishing touch. Clothing dresses the slower, warmer hours.
                Each store is led by its own team and keeps its own product list, suppliers and stock.
              </p>
              <p>
                What they share is a standard: honest descriptions, fair prices, careful packing and a welcome
                that does not change from store to store. Shop in one place and the others still feel familiar.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: ShieldCheck, title: 'Kept private', body: 'Customer details stay inside each store. The house only reads operational data.' },
                  { icon: PackageCheck, title: 'Kept separate', body: 'One catalog, one team and one ledger per organization — no mixing.' },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.title} className="rounded-2xl border border-oasis-900/10 bg-white/70 p-4">
                      <Icon className="size-[18px] text-oasis-600" aria-hidden />
                      <p className="mt-2 text-[13.5px] font-semibold text-oasis-900">{item.title}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-oasis-900/55">{item.body}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-clay-500">Our three specialized stores</p>
              <h2 className="mt-2 font-serif text-[2rem] leading-tight text-oasis-950 sm:text-[2.5rem]">Independent by design, familiar by habit</h2>
              <p className="mt-3 text-sm leading-relaxed text-oasis-900/65">
                A drinks counter and a clothing rack need different shelves, different suppliers and different
                daily habits. So each organization runs on its own — and reports to one house standard.
              </p>
            </div>

            <div className="mt-10 divide-y divide-oasis-900/10 border-y border-oasis-900/10">
              {[
                { icon: Coffee, title: 'Beverage runs on freshness', body: 'Recipes, cup sizes and daily restocks change quickly. The beverage team works from its own supplier list and movement log.' },
                { icon: Gem, title: 'Accessories runs on detail', body: 'Small pieces need careful counts and clear photos. The accessories team keeps its own curated catalog and checkout sales.' },
                { icon: Truck, title: 'Clothing runs on fit', body: 'Sizes, seasons and returns move at their own pace. The clothing team owns its apparel catalog, warehouses and fulfillment.' },
              ].map((row) => {
                const Icon = row.icon
                return (
                  <div key={row.title} className="grid gap-3 py-6 sm:grid-cols-[auto_1fr_1.1fr] sm:items-start sm:gap-6">
                    <span className="grid size-11 place-items-center rounded-2xl border border-oasis-900/10 bg-white/80 text-oasis-700">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <h3 className="font-serif text-[19px] leading-snug text-oasis-950">{row.title}</h3>
                    <p className="text-[13.5px] leading-relaxed text-oasis-900/60">{row.body}</p>
                  </div>
                )
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-oasis-900/10 bg-oasis-50/70 px-5 py-4">
              <p className="max-w-xl text-[13px] leading-relaxed text-oasis-900/70">
                <span className="font-semibold text-oasis-900">The shared standard:</span> one house view of sales and stock,
                and never a customer list in the admin portal.
              </p>
              <button
                type="button" onClick={() => setLoginOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-oasis-900 px-5 text-[13px] font-semibold text-sand-50 transition-colors hover:bg-oasis-800"
              >
                <LockKeyhole className="size-3.5 text-gold-300" aria-hidden />
                Super Admin Portal
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-oasis-950 text-sand-200">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-sand-50/10 text-gold-300">
                  <LeafMark className="size-4" />
                </span>
                <span className="font-serif text-[19px] font-semibold text-sand-50">Oasis House</span>
              </div>
              <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-sand-200/55">
                Drinks, accessories and clothing under one calm roof. Three specialist stores, one shared standard.
              </p>
            </div>

            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-sand-200/40">The stores</p>
              <ul className="mt-4 space-y-2.5 text-[13px]">
                {STORES.map((store) => (
                  <li key={store.id}>
                    <button type="button" onClick={() => openStore(store)} className="inline-flex items-center gap-1.5 text-sand-200/75 transition-colors hover:text-gold-300">
                      {store.name}
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-sand-200/40">The house</p>
              <ul className="mt-4 space-y-2.5 text-[13px]">
                <li><a href="#about" onClick={(event) => jump(event, 'about')} className="text-sand-200/75 transition-colors hover:text-gold-300">About Oasis House</a></li>
                <li><a href="#how" onClick={(event) => jump(event, 'how')} className="text-sand-200/75 transition-colors hover:text-gold-300">How it works</a></li>
                <li>
                  <button type="button" onClick={() => setLoginOpen(true)} className="inline-flex items-center gap-1.5 text-sand-200/75 transition-colors hover:text-gold-300">
                    <LockKeyhole className="size-3.5" aria-hidden />
                    Super Admin Portal
                  </button>
                </li>
              </ul>
              <p className="mt-5 text-[11.5px] leading-relaxed text-sand-200/35">
                Live catalogs from each store. Operational data only — no customer records.
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[11.5px] text-sand-200/40 sm:flex-row sm:items-center sm:justify-between">
            <p>© {YEAR} Oasis House. All rights reserved.</p>
            <p className="flex items-center gap-1.5"><Check className="size-3 text-oasis-400" aria-hidden /> Three stores. One standard.</p>
          </div>
        </div>
      </footer>

      {loginOpen && <LoginDialog onClose={() => setLoginOpen(false)} />}
    </div>
  )
}

function StoreCard({ store, onMissing }) {
  const Icon = store.icon
  const url = orgAppUrl(store.id)
  const classes = 'group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-oasis-900/10 bg-white/85 p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-oasis-900/25 hover:shadow-[0_30px_60px_-40px_rgba(6,37,28,0.6)] focus-visible:-translate-y-1'

  const body = (
    <>
      <span aria-hidden className="absolute inset-x-0 top-0 h-[3px]" style={{ background: store.accent }} />
      <span aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-32 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" style={{ background: store.accent }} />

      <span className="flex items-start justify-between gap-3">
        <span className={`grid size-12 place-items-center rounded-2xl ${store.tile}`} style={{ color: store.accent }}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="rounded-full border border-oasis-900/10 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-oasis-900/45">
          {url ? 'Open now' : 'Opening soon'}
        </span>
      </span>

      <span className="mt-5 block font-serif text-[24px] leading-tight text-oasis-950">{store.name}</span>
      <span className="mt-1 block text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: store.accent }}>{store.headline}</span>
      <span className="mt-3 block text-[13.5px] leading-relaxed text-oasis-900/65">{store.intro}</span>

      <span className="mt-5 block space-y-1.5">
        {store.items.map((item) => (
          <span key={item} className="flex items-center gap-2 text-[12.5px] text-oasis-900/60">
            <Check className="size-3.5 shrink-0 text-oasis-600" aria-hidden />
            {item}
          </span>
        ))}
      </span>

      <span className="mt-6 flex items-center justify-between gap-3 border-t border-oasis-900/10 pt-5">
        <span className="inline-flex h-10 items-center rounded-full bg-oasis-900 px-4 text-[13px] font-semibold text-sand-50 transition-colors group-hover:bg-oasis-800">
          Shop {store.short}
        </span>
        <span className="grid size-9 place-items-center rounded-full border border-oasis-900/15 text-oasis-800 transition-colors group-hover:border-oasis-900/35 group-hover:bg-oasis-900 group-hover:text-sand-50">
          <ArrowUpRight className="size-4" aria-hidden />
        </span>
      </span>
    </>
  )

  if (url) {
    return <a href={url} target="_blank" rel="noopener noreferrer" className={classes} aria-label={`Shop ${store.name} — opens in a new tab`}>{body}</a>
  }
  return <button type="button" onClick={() => onMissing(store)} className={classes}>{body}</button>
}

function LeafMark({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M20 4c0 8.5-4.9 13.3-12.2 13.3H4.6C4.6 9.4 9.9 4 20 4Z" fill="currentColor" opacity="0.92" />
      <path d="M4 21c1.6-5.4 5.2-9 11-11.2" stroke="#0b352a" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
    </svg>
  )
}

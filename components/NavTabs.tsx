'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/leads', label: 'Pipeline' },
  { href: '/uppfoljning', label: 'Uppföljning' },
  { href: '/svar', label: 'Svar' },
  { href: '/dashboard', label: 'Dashboard' },
]

export default function NavTabs() {
  const pathname = usePathname()

  return (
    <nav className="flex items-center gap-1 mb-8 border-b border-gray-200 pb-0">
      {TABS.map(({ href, label }) => {
        const isActive = pathname === href
        return (
          <Link
            key={href}
            href={href}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              isActive
                ? 'text-gray-900 border-gray-900'
                : 'text-gray-500 border-transparent hover:text-gray-800 hover:border-gray-300'
            }`}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}

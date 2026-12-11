import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function Svg({ size = 16, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const IconBook = (p: P) => (
  <Svg {...p}>
    <path d="M3 5.500c2.500-1 5.500-1 9 .800 3.500-1.800 6.500-1.800 9-.800V19c-2.500-1-5.500-1-9 .800-3.500-1.800-6.500-1.800-9-.800z" />
    <path d="M12 6.300v13.500" />
  </Svg>
)
export const IconFlask = (p: P) => (
  <Svg {...p}>
    <path d="M9.500 3h5M10 3v6.500L4.800 18.300A1.800 1.800 0 0 0 6.400 21h11.200a1.800 1.800 0 0 0 1.600-2.700L14 9.500V3" />
    <path d="M7.500 15h9" />
  </Svg>
)
export const IconGrid = (p: P) => (
  <Svg {...p}>
    <rect x="3.500" y="3.500" width="7" height="7" rx="1.600" />
    <rect x="13.500" y="3.500" width="7" height="7" rx="1.600" />
    <rect x="3.500" y="13.500" width="7" height="7" rx="1.600" />
    <rect x="13.500" y="13.500" width="7" height="7" rx="1.600" />
  </Svg>
)
export const IconMap = (p: P) => (
  <Svg {...p}>
    <path d="M9 4L3.500 6v14L9 18l6 2 5.500-2V4L15 6z" />
    <path d="M9 4v14M15 6v14" />
  </Svg>
)
export const IconFolder = ({ color = '#e8a36a', ...p }: P & { color?: string }) => (
  <Svg {...p} strokeWidth={1.7}>
    <path d="M3 7.500A2 2 0 0 1 5 5.500h4l2 2.200h8a2 2 0 0 1 2 2V17.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill={color} />
  </Svg>
)
export const IconDoc = (p: P) => (
  <Svg {...p}>
    <path d="M6.500 3.500h7.500l4 4V20a.500.500 0 0 1-.500.500h-11A.500.500 0 0 1 6 20V4a.500.500 0 0 1 .500-.500z" />
    <path d="M13.500 3.500V8h4.500" />
  </Svg>
)
export const IconLock = (p: P) => (
  <Svg {...p}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
)
export const IconChevron = (p: P) => (
  <Svg {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
)
export const IconClock = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7.500V12l3 2" />
  </Svg>
)
export const IconBars = (p: P) => (
  <Svg {...p}>
    <path d="M5 19v-4M10 19V11M15 19V8M20 19V4" />
  </Svg>
)
export const IconSteps = (p: P) => (
  <Svg {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M3.500 5l1 1 1.800-2M3.500 11l1 1 1.800-2M3.500 17l1 1 1.800-2" />
  </Svg>
)
export const IconReplay = (p: P) => (
  <Svg {...p}>
    <path d="M4 12a8 8 0 1 0 2.600-5.900" />
    <path d="M4 4.500v4.200h4.200" />
  </Svg>
)
export const IconPause = (p: P) => (
  <Svg {...p}>
    <rect x="6.500" y="5" width="3.500" height="14" rx="1" />
    <rect x="14" y="5" width="3.500" height="14" rx="1" />
  </Svg>
)
export const IconPlay = (p: P) => (
  <Svg {...p}>
    <path d="M7.500 5v14l11-7z" />
  </Svg>
)
export const IconArrowLeft = (p: P) => (
  <Svg {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
)
export const IconArrowRight = (p: P) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
)
export const IconSpark = (p: P) => (
  <Svg {...p}>
    <path d="M12 3.500l1.800 4.700 4.700 1.800-4.700 1.800L12 16.500l-1.800-4.700L5.500 10l4.700-1.800z" />
    <path d="M18.500 15.500l.800 2 2 .800-2 .800-.800 2-.800-2-2-.800 2-.800z" />
  </Svg>
)
export const IconCheck = (p: P) => (
  <Svg {...p}>
    <path d="M5 12.500l4.500 4.500L19 7.500" />
  </Svg>
)
export const IconX = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
)
export const IconPlus = (p: P) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const IconShield = (p: P) => (
  <Svg {...p}>
    <path d="M12 3l7.500 3v5.500c0 4.600-3 8.300-7.500 9.500-4.500-1.200-7.500-4.900-7.500-9.500V6z" />
    <path d="M9 12l2.200 2.200L15.200 10" />
  </Svg>
)
export const IconBug = (p: P) => (
  <Svg {...p}>
    <rect x="8" y="7" width="8" height="12" rx="4" />
    <path d="M9 4l1.500 2.500M15 4l-1.500 2.500M4 10h4M16 10h4M4 15h4M16 15h4M12 11v8" />
  </Svg>
)
export const IconBolt = (p: P) => (
  <Svg {...p}>
    <path d="M13 3L5 13.500h6L10 21l8-10.500h-6z" />
  </Svg>
)
export const IconCookie = (p: P) => (
  <Svg {...p}>
    <path d="M20.500 12.500A8.500 8.500 0 1 1 11.500 3.500a3.500 3.500 0 0 0 4 4 3.500 3.500 0 0 0 5 5z" />
    <path d="M9 10h.01M8.500 15h.01M13.500 14.500h.01" strokeWidth={2.6} />
  </Svg>
)
export const IconLayers = (p: P) => (
  <Svg {...p}>
    <path d="M12 3.500l9 5-9 5-9-5z" />
    <path d="M3 13.500l9 5 9-5" />
  </Svg>
)
export const IconEye = (p: P) => (
  <Svg {...p}>
    <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />
    <circle cx="12" cy="12" r="2.800" />
  </Svg>
)
export const IconUser = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.800" />
    <path d="M4.500 20c.800-4 3.800-6 7.500-6s6.700 2 7.500 6" />
  </Svg>
)
export const IconServer = (p: P) => (
  <Svg {...p}>
    <rect x="3.500" y="4" width="17" height="6.500" rx="1.600" />
    <rect x="3.500" y="13.500" width="17" height="6.500" rx="1.600" />
    <path d="M7 7.300h.01M7 16.800h.01" strokeWidth={2.6} />
  </Svg>
)
export const IconCode = (p: P) => (
  <Svg {...p}>
    <path d="M8.500 7l-5 5 5 5M15.500 7l5 5-5 5M13.500 4.500l-3 15" />
  </Svg>
)
export const IconTrash = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h16M9 7V4.500h6V7M6.500 7l1 13h9l1-13" />
  </Svg>
)
export const IconFlag = (p: P) => (
  <Svg {...p}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Svg>
)
export const IconHand = (p: P) => (
  <Svg {...p}>
    <path d="M8 12V5.500a1.500 1.500 0 0 1 3 0V11M11 10.500v-6a1.500 1.500 0 0 1 3 0V11M14 11V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 7-6 7s-5-2-6.500-5l-1.200-2.600a1.400 1.400 0 0 1 2.400-1.400L8 14" />
  </Svg>
)
export const IconTarget = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
)
export const IconGauge = (p: P) => (
  <Svg {...p}>
    <path d="M4 16a8 8 0 1 1 16 0" />
    <path d="M12 16l4-5" />
  </Svg>
)
export const IconSidebar = (p: P) => (
  <Svg {...p}>
    <rect x="3.500" y="4.500" width="17" height="15" rx="2.500" />
    <path d="M9.500 4.500v15" />
    <path d="M5.800 8.500h1.400M5.800 11.500h1.400" />
  </Svg>
)
export const IconSearch = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.500" />
    <path d="M16 16l4.500 4.500" />
  </Svg>
)
export const IconMail = (p: P) => (
  <Svg {...p}>
    <rect x="3.500" y="5.500" width="17" height="13" rx="2" />
    <path d="M4 7l8 6 8-6" />
  </Svg>
)
export const IconTerminal = (p: P) => (
  <Svg {...p}>
    <rect x="3.500" y="4.500" width="17" height="15" rx="2.500" />
    <path d="M7.500 9.500l3 2.500-3 2.500M12.500 15h4" />
  </Svg>
)
export const IconDatabase = (p: P) => (
  <Svg {...p}>
    <ellipse cx="12" cy="6.500" rx="7.500" ry="3" />
    <path d="M4.500 6.500v11c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3v-11M4.500 12c0 1.700 3.400 3 7.500 3s7.500-1.300 7.500-3" />
  </Svg>
)
export const IconPin = (p: P) => (
  <Svg {...p}>
    <path d="M9 3.500h6M10 3.500v5.200L6.800 12.500h10.400L14 8.700V3.500" />
    <path d="M12 12.500v8" />
  </Svg>
)
export const IconHome = (p: P) => (
  <Svg {...p}>
    <path d="M3.500 11L12 4l8.500 7" />
    <path d="M5.500 9.500V20h13V9.500" />
    <path d="M10 20v-5.500h4V20" />
  </Svg>
)

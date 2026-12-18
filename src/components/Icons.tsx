type P = { className?: string };
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const SearchIcon = ({ className }: P) => (<svg {...base} className={className}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const CartIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg>);
export const MenuIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const ChevronDown = ({ className }: P) => (<svg {...base} width={12} height={12} strokeWidth={2.4} className={className}><path d="m6 9 6 6 6-6" /></svg>);
export const ChevronLeft = ({ className }: P) => (<svg {...base} className={className}><path d="m15 5-7 7 7 7" /></svg>);
export const ChevronRight = ({ className }: P) => (<svg {...base} className={className}><path d="m9 5 7 7-7 7" /></svg>);
export const ChevronUp = ({ className }: P) => (<svg {...base} className={className}><path d="m5 15 7-7 7 7" /></svg>);
export const TruckIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M2 6h11v10H2zM13 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.6" /><circle cx="16.5" cy="17.5" r="1.6" /></svg>);
export const ProofIcon = ({ className }: P) => (<svg {...base} className={className}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></svg>);
export const ChatIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" /></svg>);
export const InstagramIcon = ({ className }: P) => (<svg {...base} className={className}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.8" /><circle cx="17" cy="7" r=".6" fill="currentColor" /></svg>);
export const FacebookIcon = ({ className }: P) => (<svg {...base} className={className}><path d="M14 8h2.5V4.5H14a3.5 3.5 0 0 0-3.5 3.5v2H8V13.5h2.5V21H14v-7.5h2.5L17 10h-3V8.4c0-.2.2-.4.4-.4Z" /></svg>);

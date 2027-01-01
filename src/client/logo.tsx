/** A hole with the square a crew sprays around it, open at one corner where the can lifts off. */
export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <path d="M12.5 21.200c-.6-3.900 2.700-6.700 6.900-7 4.700-.4 8.700 1.500 9 5.300.3 3.900-2.800 6.900-7.800 7.100-4.500.2-7.500-1.700-8.100-5.400Z" fill="currentColor" />
    <path d="M27.500 4.200 5.100 5.300 4.300 35.400l31.200-.8.5-27" fill="none" stroke="var(--paint-bright)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const Logo = () => <span style={{ display: "inline-flex", alignItems: "center", gap: ".5rem", fontWeight: 900, fontSize: "1.4rem", letterSpacing: "-.02em", lineHeight: 1 }}><Mark /><span style={{ paddingTop: ".2em" }}>Patchturn</span></span>;

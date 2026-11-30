const LONG_CACHE = "public, max-age=86400, stale-while-revalidate=604800";

// Enforced on every route. Checked with a production build in Playwright across
// every route type (embeds, 3D scenes, docs, résumé) with zero violations.
//
//   script-src   Next's inline runtime and the theme script in <head>; Vercel
//                Analytics and Speed Insights (same-origin /_vercel/* on Vercel,
//                va.vercel-scripts.com in dev); 'wasm-unsafe-eval' for three's
//                meshopt decoder, which uipack's tennis model needs (WebAssembly
//                only; it does not allow eval())
//   style-src    inline <style> blocks (font roles, the ground, the diagram
//                theme) and style attributes
//   img-src      next/image, data: for blur placeholders
//   font-src     next/font self-hosts Google Fonts
//   connect-src  Analytics and Speed Insights beacons; Microsoft Clarity
//                (script, beacons and its c.bing.com sync pixel) in all three
//   frame-src    YouTube and Figma embeds in Archive entries (/works)
const CSP = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://va.vercel-scripts.com https://*.clarity.ms https://c.bing.com",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https://*.clarity.ms https://c.bing.com",
	"font-src 'self'",
	"connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com https://*.clarity.ms https://c.bing.com",
	"frame-src https://www.youtube.com https://www.youtube-nocookie.com https://embed.figma.com https://www.figma.com",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join("; ");

module.exports = {
	reactStrictMode: true,
	// AGENTS.md is hand-written; stop `next dev` appending its managed block.
	agentRules: false,
	poweredByHeader: false,
	images: {
		formats: ["image/avif", "image/webp"],
	},
	async redirects() {
		return [
			{
				source: "/:path*",
				has: [{ type: "host", value: "www.junxiong.dev" }],
				destination: "https://junxiong.dev/:path*",
				permanent: true,
			},
			{ source: "/skill-eval-pack", destination: "/skillsmith", permanent: true },
			{ source: "/skillpack", destination: "/skills", permanent: true },
			// Archive entries open in place on /works; their old pages land on the row.
			{ source: "/works/:slug", destination: "/works#:slug", permanent: true },
			// Engine v1 is one page with a section per update (ids 1-1 … 1-8). The update pages
			// /v1/1.N and the older v3–v7 pages redirect to their section; /v2 is the Engine v2 page.
			...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
				source: `/trading-engine/v1/1.${n}`,
				destination: `/trading-engine/v1#1-${n}`,
				permanent: true,
			})),
			...[3, 4, 5, 6, 7].map((n) => ({
				source: `/trading-engine/v${n}`,
				destination: `/trading-engine/v1#1-${n}`,
				permanent: true,
			})),
			// The asset browser moved to the uipack docs site.
			{ source: "/assets", destination: "https://ui.junxiong.dev/gallery", permanent: true },
			{
				source: "/jobforge",
				destination: "https://github.com/ong6/skills/tree/main/skills/interview-prep",
				permanent: true,
			},
		];
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Strict-Transport-Security",
						value: "max-age=63072000; includeSubDomains; preload",
					},
					{
						key: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=()",
					},
					{ key: "Content-Security-Policy", value: CSP },
				],
			},
			// Images keep mutable filenames, so `immutable` would strand a replaced
			// file in caches. A day of freshness plus a week of SWR is the safe swap.
			{
				source: "/images/:path*",
				headers: [{ key: "Cache-Control", value: LONG_CACHE }],
			},
			{
				source: "/favicon.ico",
				headers: [{ key: "Cache-Control", value: LONG_CACHE }],
			},
			{
				source: "/apple-touch-icon.png",
				headers: [{ key: "Cache-Control", value: LONG_CACHE }],
			},
		];
	},
};

/**
 * The people who made the cities: /authors and /authors/<slug>, "Made by" on the cards and maps. A post names its
 * author by slug (frontmatter `author`, posts.ts). Profiles follow what each person says on their own site;
 * photos are in web/public/authors/<slug>.jpg (256², from their GitHub profile or site).
 */
export interface Author {
  name: string;
  /** their own site */
  url: string;
  /** one line under the name */
  role: string;
  /** a few short paragraphs about them */
  bio: string[];
  /** profiles elsewhere, shown in this order */
  social: Partial<Record<"x" | "bluesky" | "github" | "linkedin", string>>;
  /** what they build and run now, the most active first */
  /** `text` may hold [label](url) links */
  projects: Array<{ name: string; url?: string; text: string }>;
  /** cities on this site (/<slug>) and elsewhere (href) */
  cities: Array<{ slug: string; title: string; href?: string }>;
}

export const SOCIAL_NAMES = { x: "X", bluesky: "Bluesky", github: "GitHub", linkedin: "LinkedIn" } as const;

export const AUTHORS: Record<string, Author> = {
  "dmytro-krasun": {
    name: "Dmytro Krasun", url: "https://dmytrokrasun.com",
    role: "Software engineer and founder of ScreenshotOne",
    bio: [
      "Dmytro builds and runs software products. His main business is ScreenshotOne, a screenshot API for developers and AI agents used by more than a thousand paying businesses.",
      "Around it he runs a few smaller tools and guides about Open Graph cards and Puppeteer, and a lab of side projects, this map among them. He writes about building a business and talks about it on podcasts.",
    ],
    social: { x: "https://x.com/DmytroKrasun", bluesky: "https://bsky.app/profile/dmytrokrasun.com", github: "https://github.com/krasun", linkedin: "https://www.linkedin.com/in/dmytrokrasun/" },
    projects: [
      { name: "ScreenshotOne", url: "https://screenshotone.com", text: "One of [the best screenshot APIs](https://screenshotapis.com/) for developers and AI agents." },
      { name: "Screenshot APIs", url: "https://screenshotapis.com/", text: "A directory of screenshot APIs compared by price, features and real previews." },
      { name: "Web Crawlers", url: "https://webcrawlers.dev/", text: "A directory of web scraping APIs, browser platforms, crawler frameworks and proxy tools." },
      { name: "AllProxyBenchmarks", url: "https://allproxybenchmarks.com/", text: "Proxy providers compared by price, pool, targeting and trials." },
      { name: "Explore Economy", url: "https://exploreeconomy.com/", text: "Interactive maps of how money moves through an economy, from official open data." },
      { name: "Open Graph Examples", url: "https://opengraphexamples.com/", text: "Advice and tools for better social cards." },
      { name: "Open Graph Debugger", url: "https://opengraphdebug.com", text: "Validate your Open Graph tags." },
      { name: "Puppeteer Guide", url: "https://puppeteer.guide", text: "A guide to the Puppeteer library." },
      { name: "Is Software Solved", url: "https://issoftwaresolved.com/", text: "How ready AI is to do software work." },
      { name: "Shops Gallery", url: "https://shops.gallery/", text: "An inspiration gallery of ecommerce website designs." },
    ],
    cities: [{ slug: "tel-aviv-yafo", title: "Tel Aviv-Yafo" }],
  },
  "lukas-hermann": {
    name: "Lukas Hermann", url: "https://lukashermann.dev/",
    role: "Founder of Stagetimer and Rundown Studio",
    bio: [
      "Lukas is an entrepreneur and full-stack developer in Stuttgart. He runs two bootstrapped, profitable products for event production: Stagetimer, a remote-controlled countdown timer for presenters, and Rundown Studio, real-time rundown software for show callers and broadcast teams.",
      "Before working on his own he was a product owner at Seervision and a frontend developer at Laserhub. He writes, in English and German, about bootstrapping SaaS and running a company in Germany.",
    ],
    social: { x: "https://x.com/_lhermann", github: "https://github.com/lhermann", linkedin: "https://www.linkedin.com/in/lukas-hermann/" },
    projects: [
      { name: "Stagetimer", url: "https://stagetimer.io/", text: "Countdown timers for events, controlled remotely." },
      { name: "Rundown Studio", url: "https://rundownstudio.app/", text: "Real-time rundowns for show callers and producers." },
    ],
    cities: [{ slug: "stuttgart", title: "Stuttgart" }],
  },
  "andrej-simunaj": {
    name: "Andrej Šimunaj", url: "https://zeropointstudio.io",
    role: "Founder and CEO of Zero Point Studio",
    bio: [
      "Andrej founded Zero Point Studio, an AI product studio and engineering agency. He has more than 20 years in software and has founded four companies.",
      "The studio builds and runs its own products, among them TranscriptAPI, which serves YouTube transcripts to thousands of developers, and builds custom AI systems for other companies.",
    ],
    social: { x: "https://x.com/scheemunai", linkedin: "https://www.linkedin.com/in/andrejsimunaj/" },
    projects: [
      { name: "Zero Point Studio", url: "https://zeropointstudio.io", text: "AI product studio and engineering agency." },
      { name: "TranscriptAPI", url: "https://transcriptapi.com", text: "YouTube transcript and search API." },
      { name: "Cascady", url: "https://cascady.ai", text: "Visual AI workflow canvas for creative teams." },
      { name: "CRHQ", url: "https://crhq.ai", text: "Deployment platform for autonomous AI agents." },
    ],
    cities: [{ slug: "zagreb", title: "Zagreb" }],
  },
  "maciek-chmura": {
    name: "Maciek Chmura", url: "https://maciek.cloud/",
    role: "Senior software engineer",
    bio: [
      "Maciek trained and worked as an architect before he switched to code in 2016. He builds web software for startups and large companies, from small proofs of concept to moving old frontends to modern stacks.",
      "He is a senior software engineer at Exadel, working on React and Next.js apps for cloud and server management, and builds small apps of his own on the side.",
    ],
    social: { x: "https://x.com/maciekChmura", github: "https://github.com/maciekChmura", linkedin: "https://www.linkedin.com/in/maciekchmura/" },
    projects: [
      { name: "WhisperNotes", text: "Record and summarize your notes." },
      { name: "JobPins", text: "A job board on a map." },
    ],
    cities: [{ slug: "wieliczka", title: "Wieliczka" }],
  },
  "piotr-kulpinski": {
    name: "Piotr Kulpiński", url: "https://kulpinski.dev",
    role: "Solo founder and software engineer",
    bio: [
      "Piotr builds software products and runs them end to end from Kraków, mostly directories and SaaS tools, after more than 15 years in agencies and product teams. He builds in public and writes about what he learns.",
      "Most of his time goes into Highseat, cookieless web analytics that ties revenue to the source that brought it. He also runs OpenAlternative, a directory of open source alternatives, and Dirstarter, the boilerplate behind many indie directories.",
    ],
    social: { x: "https://x.com/piotrkulpinski", bluesky: "https://bsky.app/profile/kulpinski.dev", github: "https://github.com/piotrkulpinski" },
    projects: [
      { name: "Highseat", url: "https://highseat.com", text: "Cookieless web analytics with revenue by source." },
      { name: "OpenAlternative", url: "https://openalternative.co", text: "Open source alternatives to proprietary software." },
      { name: "Dirstarter", url: "https://dirstarter.com", text: "Boilerplate for directory sites." },
      { name: "EuroAlternative", url: "https://euroalternative.eu", text: "European alternatives to big tech." },
    ],
    cities: [{ slug: "krakow", title: "Kraków" }],
  },
  "anthony-simon": {
    name: "Anthony Simon", url: "https://anthonynsimon.com",
    role: "Founder of GetDeploying",
    bio: [
      "Anthony runs GetDeploying, a site for comparing cloud providers and GPUs, along with RecodeQR and UseWebhook.",
      "Previously he bootstrapped Panelbear, a web analytics tool acquired by Cronitor, where he joined as a late co-founder, and led search at Stylight. In open source he created bild, an image library for Go, and Traduora, a translation platform.",
    ],
    social: { x: "https://x.com/anthonynsimon", github: "https://github.com/anthonynsimon" },
    projects: [
      { name: "GetDeploying", url: "https://getdeploying.com", text: "Compare cloud providers and GPUs." },
      { name: "RecodeQR", url: "https://recodeqr.com", text: "QR codes you can track and edit." },
      { name: "UseWebhook", url: "https://usewebhook.com", text: "Test webhooks from your browser." },
    ],
    cities: [{ slug: "munich", title: "Munich" }],
  },
  "jan-tursky": {
    name: "Ján Turský", url: "https://jantursky.com/",
    role: "Senior software engineer, mobile and web",
    bio: [
      "Ján is a senior software engineer in Bratislava who has built mobile and web apps since 2012: Kotlin, TypeScript, React and React Native, hardware integrations and AI model APIs, with more than 20 apps on Google Play.",
      "He was VP at REEF and has worked for O2, Ubian and Rádio Expres. His own products include LoupeKit, AddonHive and PodcastToTranscript. He built Bratislava with this project and hosts it on his own site.",
    ],
    social: { github: "https://github.com/jantursky/", linkedin: "https://www.linkedin.com/in/jantursky/" },
    projects: [
      { name: "LoupeKit", url: "https://loupekit.com/", text: "Browser panel for tech stacks, design tokens and AI-written code." },
      { name: "AddonHive", url: "https://addonhive.com/", text: "Add-ons for e-shop admins." },
      { name: "PodcastToTranscript", url: "https://podcasttotranscript.com/", text: "Podcast episodes as transcripts, summaries and chapters." },
    ],
    cities: [{ slug: "bratislava", title: "Bratislava", href: "https://bratislava.jantursky.com/" }],
  },
  "gaetano-chiriaco": {
    name: "Gaetano Chiriaco", url: "https://gaetanochiriaco.github.io/minimal-portfolio",
    role: "AI research scientist at LINKS Foundation",
    bio: [
      "Gaetano is an AI research scientist at LINKS Foundation in Turin. He works on computer vision for remote sensing and 3D data: flood and wildfire mapping from satellite imagery and segmentation of LiDAR point clouds.",
      "He holds an MS in Data Science from the University of Milano-Bicocca and a BS in Big Data Statistics from the University of Salerno.",
    ],
    social: { github: "https://github.com/gaetanochiriaco", linkedin: "https://www.linkedin.com/in/gaetano-chiriaco/" },
    projects: [
      { name: "GEOID-Flood", url: "https://arxiv.org/abs/2608.02315", text: "Multi-modal benchmark for flood segmentation from Sentinel-1, Sentinel-2 and DEM." },
      { name: "Turin3D", url: "https://arxiv.org/abs/2504.05882", text: "Aerial LiDAR dataset for urban 3D semantic segmentation." },
      { name: "Wildfire monitoring", url: "https://wildfires.gaia-project.cloud", text: "Real-time active-fire maps from VIIRS, MTG/MSG and Sentinel data." },
    ],
    cities: [{ slug: "agropoli", title: "Agropoli" }],
  },
  "jaba-shavishvili": {
    name: "Jaba Shavishvili", url: "https://jabashavishvili.com/",
    role: "Founder of the Tbilisi Hip-Hop Festival",
    bio: [
      "Jaba works in digital product and marketing in Tbilisi. He is head of ecommerce and digital at Silk Hospitality; before that he was a digital product owner at Cellfie Mobile (VEON Georgia) and worked in PR and publishing, among other things as a long-running editor at Marketer.ge.",
      "The other half of his life is music. He founded the Tbilisi Hip-Hop Festival, co-founded and chairs the Association of Georgian Music Business, and co-founded the Georgian Music Legacy Collection, a vinyl-only label reissuing overlooked Georgian recordings. He writes about Georgian music, hosts the Daira Podcast and the Digger show on Mutant Radio, and DJs as Beatchild.",
    ],
    social: { github: "https://github.com/Beatchild", linkedin: "https://www.linkedin.com/in/jabashavishvili/" },
    projects: [
      { name: "Georgian Music Legacy Collection", url: "https://gmlc.bandcamp.com/", text: "Vinyl reissues of independent Georgian music." },
      { name: "Fonoteka", url: "https://beatchild.github.io/fonoteka/", text: "An interactive archive of Georgian music, 1920 to today." },
      { name: "Daira Podcast", url: "https://soundcloud.com/daira-podcast", text: "A podcast about music." },
      { name: "Digger", url: "https://soundcloud.com/mutantradio/sets/digg-w-jaba-shavishvili", text: "His record digging show on Mutant Radio." },
    ],
    cities: [{ slug: "tbilisi", title: "Tbilisi" }],
  },
  "vassilios-zalimidis": {
    name: "Vassilios Zalimidis", url: "https://zalimidis.dev",
    role: "Full-stack developer, founder of The Weekly Dev",
    bio: [
      "Vassilios is a full-stack TypeScript developer in Brussels, working with React, Next.js and Node.js. Vassilios runs The Weekly Dev SRL and builds SaaS products end to end, with most care for apps that are fast, reliable and easy to use.",
      "Before that: full-stack and React work at Sopra Steria in Belgium and Luxembourg, and frontend development at Derbigum.",
    ],
    social: { x: "https://x.com/zalimidis", github: "https://github.com/Shuin-San", linkedin: "https://www.linkedin.com/in/vassilioszalimidis/" },
    projects: [
      { name: "Centrikos", url: "https://centrikos.com", text: "Projects and tasks, with client portals that keep clients in the loop." },
      { name: "Wkly Links", url: "https://wkly.link", text: "A privacy-first link shortener with passwords, expiry dates and analytics." },
      { name: "The Weekly Dev", url: "https://theweeklydev.com", text: "Weekly dev tips, tutorials and insights for developers." },
    ],
    cities: [{ slug: "brussels", title: "Brussels" }],
  },
  "lorenz-pfeifer": {
    name: "Lorenz Pfeifer", url: "https://pfeifer.sh",
    role: "Independent software engineer",
    bio: [
      "Lorenz is an independent software engineer in Würzburg, Germany, building web and mobile software for 12+ years. He focuses on cross-platform apps, platform architecture and developer experience through his company Pfeitec, and he also runs CleverGastro.",
    ],
    social: { github: "https://github.com/lorenzpfei", linkedin: "https://www.linkedin.com/in/lorenz-pfeifer-1b2b97145/" },
    projects: [
      { name: "Pfeitec", url: "https://pfeitec.com", text: "Helps companies take products from first prototype to production." },
      { name: "CleverGastro", url: "https://clevergastro.com", text: "Builds and runs websites for independent restaurants and cafés as a managed service." },
    ],
    cities: [{ slug: "wuerzburg", title: "Würzburg" }],
  },
};

/** the makers of a city, by city slug */
export const cityAuthors = (city: string) =>
  Object.entries(AUTHORS).filter(([, a]) => a.cities.some((c) => c.slug === city)).map(([slug, a]) => ({ slug, ...a }));

import TestImage from "@/components/TestImage";
import { createFileRoute } from "@tanstack/react-router";

import { ColorDepth } from "@/components/sea/ColorDepth";
import { Compare } from "@/components/sea/Compare";
import { DepthGauge } from "@/components/sea/DepthGauge";
import { Domains } from "@/components/sea/Domains";
import { Header } from "@/components/sea/Header";
import { Hero } from "@/components/sea/Hero";
import { MarineSnow } from "@/components/sea/MarineSnow";
import { Models } from "@/components/sea/Models";
import { Results } from "@/components/sea/Results";
import { Footer, Team } from "@/components/sea/Team";

const TITRE = "DeepSea Vision : voir les déchets sous la mer";
const DESCRIPTION =
  "Plongez dans notre projet de segmentation des déchets sous-marins : 8 610 images, quatre modèles, résultats et mission interactive.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITRE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITRE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="colonne-eau">
      <Header />
      <DepthGauge />
      <MarineSnow />
      <main>
        <Hero />
        <ColorDepth />
        <Domains />
        <Models />
        <Compare />
        <Results />
        <Team />
      </main>
      <Footer />
    </div>
  );
}

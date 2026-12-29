import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import TestImage from "@/components/TestImage";
import { MissionGame } from "@/components/mission/MissionGame";
import { Header } from "@/components/sea/Header";
import { MarineSnow } from "@/components/sea/MarineSnow";

const TITRE = "Mission robot : trouvez les déchets | DeepSea Vision";
const DESCRIPTION =
  "Six images sous-marines réelles : repérez les déchets et comparez votre œil à notre modèle.";

export const Route = createFileRoute("/mission")({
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
  component: MissionAvecChoix,
});

function Mission() {
  return (
    <>
      <MarineSnow />
      <Header />
      <main className="min-h-screen pt-24 pb-24">
        <MissionGame />
      </main>
    </>
  );
}

function MissionAvecChoix() {
  const [tester, setTester] = useState(false);
  const style = (actif: boolean) =>
    `rounded-full px-5 py-2 text-sm font-semibold ${actif ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`;

  return (
    <>
      <div hidden={tester}>
        <Mission />
      </div>
      {tester && (
        <>
          <Header />
          <main className="min-h-screen pt-24 pb-24">
            <TestImage />
          </main>
        </>
      )}
      <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 whitespace-nowrap rounded-full border bg-background p-1">
        <button className={style(!tester)} onClick={() => setTester(false)}>Jouer la mission</button>
        <button className={style(tester)} onClick={() => setTester(true)}>Tester mon image</button>
      </div>
    </>
  );
}

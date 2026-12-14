import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { projectQuery } from "#src/queries";
import { useStorage } from "#src/services";
import { buttonVariants } from "#src/ui-kit/button";
import { libraryUrl } from "#src/urls";
import { EmbeddedPlayer } from "./embedded-player";

/**
 * The Player: the Project's Title and its Source video in the Embedded player, with a way back to
 * the Library. It applies the Project's Edits without a word about them: it skips the Cuts and plays
 * the Volume changes at their level, Fades included.
 */
export function PlayProjectPage({ projectId }: { projectId: string }) {
  const {
    data: { project },
  } = useSuspenseQuery(projectQuery(useStorage(), projectId));

  return (
    <section className="flex flex-col items-start gap-4">
      <Link to={libraryUrl()} className={buttonVariants({ variant: "ghost" })}>
        <ArrowLeft />
        Back to Library
      </Link>
      <h1 className="font-semibold text-2xl">{project.title}</h1>
      <EmbeddedPlayer videoId={project.videoId} edits={project.edits} />
    </section>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { libraryQuery } from "#src/queries";
import { useStorage } from "#src/services";
import { Button } from "#src/ui-kit/button";
import { playUrl } from "#src/urls";
import { NewProjectModal } from "./new-project-modal";

/** The Library: every Project's Title, sorted, each opening the Player, and New Project. */
export function ListProjectsPage() {
  const { data: library } = useSuspenseQuery(libraryQuery(useStorage()));
  const [isCreating, setIsCreating] = useState(false);
  // Case and accents don't count: "émission" sorts with "e", "brook" before "Ocean".
  const projects = library.projects.toSorted((a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
  );

  return (
    <section aria-labelledby="library-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 id="library-heading" className="font-semibold text-2xl">
          Library
        </h1>
        <Button onClick={() => setIsCreating(true)}>
          <Plus />
          New Project
        </Button>
      </div>
      <NewProjectModal open={isCreating} onOpenChange={setIsCreating} />
      {library.unreadableFiles.length > 0 && (
        <section role="alert" className="rounded-lg border border-destructive/40 p-4 text-sm">
          <h2 className="font-semibold text-destructive">Some Projects couldn't be read.</h2>
          <ul className="mt-1 text-muted-foreground">
            {library.unreadableFiles.map((file) => (
              <li key={file.projectId}>
                {file.projectId} (error code: {file.error.kind})
              </li>
            ))}
          </ul>
        </section>
      )}
      {projects.length === 0 ? (
        <p className="text-muted-foreground">No Projects yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={playUrl(project.id)} className="block px-4 py-3 hover:bg-muted">
                {project.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

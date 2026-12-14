import { useSuspenseQuery } from "@tanstack/react-query";
import { projectQuery } from "#src/queries";
import { useStorage } from "#src/services";

/** The Player, for now a placeholder that shows the Project's Title. */
export function PlayProjectPage({ projectId }: { projectId: string }) {
  const {
    data: { project },
  } = useSuspenseQuery(projectQuery(useStorage(), projectId));

  return <h1 className="font-semibold text-2xl">{project.title}</h1>;
}

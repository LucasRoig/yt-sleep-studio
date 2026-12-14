import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { match, P } from "ts-pattern";
import { z } from "zod";
import { parseVideoInput } from "#src/projects/parse-video-input";
import type { Project } from "#src/projects/project";
import type { ExtractErr } from "#src/results/merge-result";
import { orThrow, ResultError } from "#src/results/or-throw";
import { useStorage, useYouTube } from "#src/services";
import type { Storage } from "#src/storage/storage";
import { Field, FieldDescription, FieldError, FieldLabel } from "#src/ui-kit/field";
import { Input } from "#src/ui-kit/input";
import { useAppForm } from "#src/ui-kit/use-app-form";
import type { YouTube } from "#src/youtube/youtube";

type CreateError = ExtractErr<Awaited<ReturnType<Storage["createProject"]>>>;
type LookupError = ExtractErr<Awaited<ReturnType<YouTube["lookUpVideo"]>>>;

/** What the Video field holds, and what YouTube said about it. */
type Lookup =
  | { kind: "empty" }
  | { kind: "invalid-input" }
  | { kind: "looking-up" }
  | { kind: "found"; title: string }
  | { kind: "unavailable" }
  | { kind: "unreachable"; code: Exclude<LookupError["kind"], "VIDEO_UNAVAILABLE"> };

/** How long typing pauses before the video is looked up. A paste is looked up at once. */
const LOOKUP_DEBOUNCE_MS = 400;

const newProjectSchema = z.object({
  video: z.string(),
  title: z.string().trim().min(1, "Enter a Title."),
});

/**
 * The New Project modal: the user pastes a YouTube link, the Title is filled with the video's title,
 * and Create saves a new Project with no Edits. Create waits for the lookup, unless YouTube
 * couldn't be reached: then the user types the Title.
 */
export function NewProjectModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const storage = useStorage();
  const youtube = useYouTube();
  const videoInputId = useId();
  const videoStatusId = useId();
  const [lookup, setLookup] = useState<Lookup>({ kind: "empty" });
  /** Counts lookups, so only the latest one's answer is kept. */
  const latestLookup = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The title the last successful lookup put in the Title field. */
  const foundTitle = useRef<string>(undefined);
  useEffect(() => () => clearTimeout(debounce.current), []);

  const create = useMutation({
    mutationFn: async (project: Project) => orThrow(await storage.createProject(project)),
    meta: { errorDisplay: "form" },
  });

  const form = useAppForm({
    defaultValues: { video: "", title: "" },
    validators: { onSubmit: newProjectSchema },
    onSubmit: async ({ value, formApi }) => {
      const videoId = parseVideoInput(value.video);
      if (videoId.isErr()) {
        return;
      }
      const title = value.title.trim();
      const project: Project = {
        id: crypto.randomUUID(),
        title,
        videoId: videoId.value,
        edits: [],
      };
      const failure = await create.mutateAsync(project).then(
        () => undefined,
        // The mutation throws the storage module's error values, or a bug.
        (error: unknown): CreateError["kind"] =>
          error instanceof ResultError
            ? (error as ResultError<CreateError>).kind
            : "UNEXPECTED_ERROR",
      );
      if (failure === undefined) {
        close();
        toast.success(`Created "${title}".`);
        return;
      }
      formApi.setErrorMap({
        onSubmit: {
          form: match(failure)
            .with(
              "TOKEN_CANT_WRITE",
              () =>
                "This device's token can't write to the data repo. Give it Contents: read and write.",
            )
            .with("TOKEN_REJECTED", () => "GitHub rejected this device's token. Connect it again.")
            .with(
              P.union(
                "PROJECT_INVALID",
                "REPO_NOT_FOUND",
                "RATE_LIMITED",
                "NETWORK_ERROR",
                "UNEXPECTED_ERROR",
              ),
              (code) => `Couldn't create the Project. Error code: ${code}`,
            )
            .exhaustive(),
          fields: {},
        },
      });
    },
  });

  /** Forgets the lookup and closes. The modal resets the form itself. */
  function close() {
    clearTimeout(debounce.current);
    latestLookup.current += 1;
    foundTitle.current = undefined;
    setLookup({ kind: "empty" });
    onOpenChange(false);
  }

  async function lookUp(videoId: string, request: number) {
    const video = await youtube.lookUpVideo(videoId);
    if (request !== latestLookup.current) {
      return;
    }
    if (video.isOk()) {
      setLookup({ kind: "found", title: video.value.title });
      form.setFieldValue("title", video.value.title);
      foundTitle.current = video.value.title;
      return;
    }
    // The Title mustn't stay the previous video's title, which Create would save with this one.
    if (form.getFieldValue("title") === foundTitle.current) {
      form.setFieldValue("title", "");
    }
    setLookup(
      match(video.error)
        .with({ kind: "VIDEO_UNAVAILABLE" }, (): Lookup => ({ kind: "unavailable" }))
        .with(
          { kind: P.union("RATE_LIMITED", "NETWORK_ERROR", "UNEXPECTED_ERROR") },
          (error): Lookup => ({ kind: "unreachable", code: error.kind }),
        )
        .exhaustive(),
    );
  }

  /** Looks the new input up once typing pauses, or at once after a paste. */
  function videoChanged(input: string, pasted: boolean) {
    clearTimeout(debounce.current);
    latestLookup.current += 1;
    const request = latestLookup.current;
    const videoId = parseVideoInput(input);
    if (videoId.isErr()) {
      setLookup({ kind: input.trim() === "" ? "empty" : "invalid-input" });
      return;
    }
    setLookup({ kind: "looking-up" });
    if (pasted) {
      void lookUp(videoId.value, request);
      return;
    }
    debounce.current = setTimeout(() => void lookUp(videoId.value, request), LOOKUP_DEBOUNCE_MS);
  }

  return (
    <form.AppForm>
      <form.FormModal
        open={open}
        onOpenChange={(isOpen) => (isOpen ? onOpenChange(true) : close())}
        title="New Project"
        submitLabel="Create"
        submitDisabled={lookup.kind !== "found" && lookup.kind !== "unreachable"}
      >
        <form.AppField name="video">
          {(field) => (
            <Field data-invalid={lookup.kind === "invalid-input" || lookup.kind === "unavailable"}>
              <FieldLabel htmlFor={videoInputId}>Video</FieldLabel>
              <Input
                id={videoInputId}
                name={field.name}
                autoComplete="off"
                placeholder="YouTube link or video id"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => {
                  field.handleChange(e.target.value);
                  const { nativeEvent } = e;
                  videoChanged(
                    e.target.value,
                    "inputType" in nativeEvent && nativeEvent.inputType === "insertFromPaste",
                  );
                }}
                aria-describedby={videoStatusId}
              />
              <div id={videoStatusId} aria-live="polite">
                <LookupStatus lookup={lookup} />
              </div>
            </Field>
          )}
        </form.AppField>
        <form.AppField name="title">{(field) => <field.TextField label="Title" />}</form.AppField>
      </form.FormModal>
    </form.AppForm>
  );
}

/** The line under the Video field: the lookup's progress, then the video's title or the error. */
function LookupStatus({ lookup }: { lookup: Lookup }) {
  return match(lookup)
    .with({ kind: "empty" }, () => null)
    .with({ kind: "invalid-input" }, () => (
      <FieldDescription>Not a YouTube link or video id.</FieldDescription>
    ))
    .with({ kind: "looking-up" }, () => <FieldDescription>Looking up…</FieldDescription>)
    .with({ kind: "found" }, ({ title }) => <FieldDescription>{title}</FieldDescription>)
    .with({ kind: "unavailable" }, () => (
      <FieldError>This video doesn't exist or can't be embedded.</FieldError>
    ))
    .with({ kind: "unreachable" }, ({ code }) => (
      <FieldDescription>
        Couldn't reach YouTube (error code: {code}). Type the Title yourself.
      </FieldDescription>
    ))
    .exhaustive();
}

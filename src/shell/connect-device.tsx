import { useMutation } from "@tanstack/react-query";
import { match } from "ts-pattern";
import { z } from "zod";
import { orThrow } from "#src/results/or-throw";
import { useStorage } from "#src/services";
import type { DataRepo } from "#src/storage/storage";
import { useAppForm } from "#src/ui-kit/use-app-form";
import { errorCode } from "./error-code";

const connectSchema = z.object({
  token: z.string().trim().min(1, "Enter the token."),
  repo: z
    .string()
    .trim()
    .regex(/^[\w.-]+\/[\w.-]+$/, "Enter the repo as owner/name."),
});

/**
 * The setup screen, "connect this device": asks for a token and the data repo, checks them with
 * GitHub and keeps them on this device. `repo` prefills the data repo when only the token was
 * rejected. `onConnected` runs once connected, before the form is done submitting.
 */
export function ConnectDevice({
  repo,
  onConnected,
}: {
  repo: DataRepo | undefined;
  onConnected: () => Promise<unknown>;
}) {
  const storage = useStorage();
  const connect = useMutation({
    mutationFn: async (connection: { token: string; owner: string; name: string }) =>
      orThrow(await storage.connect(connection)),
    meta: { errorDisplay: "form" },
  });
  const form = useAppForm({
    defaultValues: { token: "", repo: repo === undefined ? "" : `${repo.owner}/${repo.name}` },
    validators: { onSubmit: connectSchema },
    onSubmit: async ({ value, formApi }) => {
      const [owner = "", name = ""] = value.repo.trim().split("/");
      const failure = await connect.mutateAsync({ token: value.token.trim(), owner, name }).then(
        () => undefined,
        (error: unknown) => errorCode(error),
      );
      if (failure === undefined) {
        await onConnected();
        return;
      }
      formApi.setErrorMap({
        onSubmit: match(failure)
          .with("TOKEN_REJECTED", () => ({
            fields: { token: "Token rejected: GitHub doesn't accept this token." },
          }))
          .with("REPO_NOT_FOUND", () => ({
            fields: { repo: "Repo not found, or this token can't reach it." },
          }))
          // The other codes come from outside the form's own concerns: shown as a form error.
          .otherwise((code) => ({ form: `Couldn't connect. Error code: ${code}`, fields: {} })),
      });
    },
  });

  return (
    <section aria-labelledby="connect-heading" className="mx-auto flex max-w-md flex-col gap-4">
      <h1 id="connect-heading" className="font-semibold text-2xl">
        Connect this device
      </h1>
      <p className="text-muted-foreground text-sm">
        {repo === undefined
          ? "Enter a fine-grained token limited to your data repo, with Contents: read and write, and the repo as owner/name."
          : "GitHub rejected this device's token. Enter a new one."}
      </p>
      <form.AppForm>
        <form.FormRoot>
          <form.AppField name="token">
            {(field) => <field.TextField label="Token" type="password" />}
          </form.AppField>
          <form.AppField name="repo">
            {(field) => <field.TextField label="Data repo" placeholder="owner/name" />}
          </form.AppField>
          <form.FormErrors />
          <form.SubmitButton>Connect</form.SubmitButton>
        </form.FormRoot>
      </form.AppForm>
    </section>
  );
}

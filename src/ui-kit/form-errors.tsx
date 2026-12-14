import { FieldError } from "./field";
import { useFormContext } from "./form-contexts";

/** The form-level errors (`form.setErrorMap({ onSubmit: { form } })`). Schema issues belong to the fields and are skipped. */
export function FormErrors() {
  const form = useFormContext();

  return (
    <form.Subscribe selector={(state) => state.errors}>
      {(errors) => (
        <FieldError
          errors={errors
            .flat()
            .filter((error) => typeof error === "string")
            .map((message) => ({ message }))}
        />
      )}
    </form.Subscribe>
  );
}

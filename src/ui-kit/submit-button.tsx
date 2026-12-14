import { Button } from "./button";
import { useFormContext } from "./form-contexts";

/** The form's submit button: disabled while the form is submitting, or when `disabled` is set. */
export function SubmitButton(props: { children: React.ReactNode; disabled?: boolean }) {
  const form = useFormContext();

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" form={form.formId} disabled={isSubmitting || props.disabled}>
          {props.children}
        </Button>
      )}
    </form.Subscribe>
  );
}

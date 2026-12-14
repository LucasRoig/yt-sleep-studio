import { Button } from "./button";
import { useFormContext } from "./form-contexts";

export function SubmitButton(props: { children: React.ReactNode }) {
  const form = useFormContext();

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" form={form.formId} disabled={isSubmitting}>
          {props.children}
        </Button>
      )}
    </form.Subscribe>
  );
}

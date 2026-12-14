import { useRef } from "react";
import { cn } from "./cn";
import { useFormContext } from "./form-contexts";

export function FormRoot(props: { children: React.ReactNode; className?: string }) {
  const form = useFormContext();
  const ref = useRef<HTMLFormElement>(null);

  const submit = async () => {
    await form.handleSubmit();
    if (form.state.isValid) {
      return;
    }
    // Wait for React to render the fields' aria-invalid before looking for them.
    requestAnimationFrame(() => {
      const firstInvalid = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (!firstInvalid) {
        return;
      }
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  return (
    <form
      id={form.formId}
      ref={ref}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void submit();
      }}
      className={cn("flex flex-col gap-5", props.className)}
    >
      {props.children}
    </form>
  );
}

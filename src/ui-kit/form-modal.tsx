import { Button } from "./button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog";
import { useFormContext } from "./form-contexts";
import { FormErrors } from "./form-errors";
import { FormRoot } from "./form-root";
import { SubmitButton } from "./submit-button";

export function FormModal(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  /** Disables the submit button, for a form that can't be submitted yet. */
  submitDisabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const form = useFormContext();

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      // Reset once closed, whoever closed it: Cancel, Escape, or the caller after a successful submit.
      onOpenChangeComplete={(open) => {
        if (!open) {
          form.reset();
        }
      }}
      disablePointerDismissal
    >
      <DialogContent className={props.className}>
        <DialogHeader>
          <DialogTitle>{props.title}</DialogTitle>
        </DialogHeader>
        <FormRoot>
          {props.children}
          <FormErrors />
        </FormRoot>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <SubmitButton disabled={props.submitDisabled}>{props.submitLabel}</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

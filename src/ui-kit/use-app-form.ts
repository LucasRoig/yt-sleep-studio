import { createFormHook } from "@tanstack/react-form";
import { fieldContext, formContext } from "./form-contexts";
import { FormErrors } from "./form-errors";
import { FormModal } from "./form-modal";
import { FormRoot } from "./form-root";
import { SubmitButton } from "./submit-button";
import { TextField } from "./text-field";

export const { useAppForm, withForm, withFieldGroup } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
  },
  formComponents: {
    FormRoot,
    SubmitButton,
    FormErrors,
    FormModal,
  },
});

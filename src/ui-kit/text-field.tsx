import { useId } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "./field";
import { useFieldContext } from "./form-contexts";
import { Input } from "./input";

export function TextField(props: {
  label: string;
  description?: string;
  placeholder?: string;
  type?: React.ComponentProps<typeof Input>["type"];
  autoComplete?: React.ComponentProps<typeof Input>["autoComplete"];
}) {
  const { type = "text", autoComplete = "off" } = props;
  const id = useId();
  const field = useFieldContext<string>();
  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
      {/* Password managers (LastPass) inject an element next to the input: this wrapper keeps it out of the Field's flex layout. */}
      <div>
        <Input
          id={id}
          name={field.name}
          type={type}
          autoComplete={autoComplete}
          placeholder={props.placeholder}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(e) => field.handleChange(e.target.value)}
          aria-invalid={isInvalid}
        />
      </div>
      {props.description && <FieldDescription>{props.description}</FieldDescription>}
      {isInvalid && (
        <FieldError
          errors={field.state.meta.errors.map((error) =>
            typeof error === "string" ? { message: error } : error,
          )}
        />
      )}
    </Field>
  );
}

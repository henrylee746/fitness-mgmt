import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Control, Controller } from "react-hook-form";
import { FaUser } from "react-icons/fa";
import { IoMdFitness } from "react-icons/io";
import { RiAdminFill } from "react-icons/ri";

export function RoleRadioGroup({
  control,
}: {
  control: Control<{ role: "member" | "trainer" | "admin" }>;
}) {
  return (
    // Control is the form control from react-hook-form
    // Necessary for third-party controlled components
    //Operates on the role field, so Control assigns to type: string
    <Controller
      name="role"
      control={control}
      render={({ field }) => (
        <RadioGroup
          value={field.value}
          onValueChange={field.onChange}
          className="w-fit"
        >
          <Field orientation="horizontal">
            <RadioGroupItem value="member" id="desc-r1" />
            <FieldContent>
              <FieldLabel
                htmlFor="desc-r1"
                className="text-sm tracking-wider uppercase"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                Member
                <FaUser size={15} />{" "}
              </FieldLabel>
              <FieldDescription className="text-sm tracking-wider">
                Update metrics/personal details, book classes, write goals
              </FieldDescription>
            </FieldContent>
          </Field>
          <Field orientation="horizontal">
            <RadioGroupItem value="trainer" id="desc-r2" />
            <FieldContent>
              <FieldLabel
                htmlFor="desc-r2"
                className="text-sm tracking-wider uppercase"
              >
                Member + Trainer <IoMdFitness size={15} />{" "}
              </FieldLabel>
              <FieldDescription className="text-sm tracking-wider">
                In addition to member: View member metrics, see upcoming trainer
                sessions
              </FieldDescription>
            </FieldContent>
          </Field>
          <Field orientation="horizontal">
            <RadioGroupItem value="admin" id="desc-r3" />
            <FieldContent>
              <FieldLabel
                htmlFor="desc-r3"
                className="text-sm tracking-wider uppercase"
                style={{ fontFamily: "var(--font-sans)" }}
              >
                Member + Admin <RiAdminFill size={15} />{" "}
              </FieldLabel>
              <FieldDescription className="text-sm tracking-wider">
                In addition to member and trainer: Create sessions, assign rooms
              </FieldDescription>
            </FieldContent>
          </Field>
        </RadioGroup>
      )}
    />
  );
}

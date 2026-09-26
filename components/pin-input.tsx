"use client";

import { PIN_LENGTH } from "@/lib/auth-policy";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "./ui/input-otp";

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
};

export function PinInput({ value, onChange, disabled, error }: Props) {
  return (
    <InputOTP
      type="password"
      inputMode="numeric"
      pattern="\d*"
      minLength={PIN_LENGTH}
      maxLength={PIN_LENGTH}
      value={value}
      disabled={disabled}
      onChange={(value) => {
        onChange(value.replace(/\D/g, "").slice(0, PIN_LENGTH));
      }}
      aria-label="PIN"
      aria-invalid={error}
    >
      <InputOTPGroup className="gap-2 *:data-[slot=input-otp-slot]:bg-background *:data-[slot=input-otp-slot]:rounded-md *:data-[slot=input-otp-slot]:size-10 *:data-[slot=input-otp-slot]:data-[active=true]:ring-0 *:data-[slot=input-otp-slot]:data-[active=true]:border-primary/50 *:data-[slot=input-otp-slot]:border">
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <InputOTPSlot key={i} index={i} />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}

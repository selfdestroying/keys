"use client";

import { InputOTP, InputOTPGroup, InputOTPSlot } from "./ui/input-otp";

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  autoComplete?: string;
  minLength?: number;
  maxLength?: number;
};

export function PinInput({
  value,
  onChange,
  disabled,
  error,
  autoFocus,
  autoComplete = "current-password",
  minLength = 6,
  maxLength = 6,
}: Props) {
  return (
    <InputOTP
      type="password"
      inputMode="numeric"
      pattern="\d*"
      minLength={minLength}
      maxLength={maxLength}
      value={value}
      disabled={disabled}
      onChange={(value) => {
        onChange(value.replace(/\D/g, "").slice(0, maxLength));
      }}
      aria-label="PIN"
      aria-invalid={error}
    >
      <InputOTPGroup className="gap-2 *:data-[slot=input-otp-slot]:bg-background *:data-[slot=input-otp-slot]:rounded-md *:data-[slot=input-otp-slot]:size-10 *:data-[slot=input-otp-slot]:data-[active=true]:ring-0 *:data-[slot=input-otp-slot]:data-[active=true]:border-primary/50 *:data-[slot=input-otp-slot]:border">
        <InputOTPSlot index={0} />
        <InputOTPSlot index={1} />
        <InputOTPSlot index={2} />
        <InputOTPSlot index={3} />
        <InputOTPSlot index={4} />
        <InputOTPSlot index={5} />
      </InputOTPGroup>
    </InputOTP>
  );
}

import { Form } from "react-router";
import { Button } from "~/common/components/ui/button";
import { cn } from "~/lib/utils";

// 인증 흐름(아이디/비번 찾기 등) 공용 UI 조각

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col min-h-screen bg-primary/50"
      style={{
        paddingTop: "max(3.125rem, var(--safe-area-inset-top))",
        paddingBottom: "max(1.5rem, var(--safe-area-inset-bottom))",
      }}
    >
      <div className="flex w-full flex-col items-center gap-4 px-6">
        <span className="text-center font-arimo text-[40px] font-bold italic leading-[100%] text-secondary">
          KEND
        </span>
      </div>
      <div className="flex w-full flex-col items-start gap-8 pt-10 px-6 flex-1">
        <div className="flex flex-col gap-2 self-stretch">
          <span className="text-xl leading-[130%] tracking-[-0.4px] text-secondary text-center">
            {title}
          </span>
          <span className="text-sm leading-[140%] text-center text-muted-foreground">
            {subtitle}
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex w-full px-4 py-3 rounded-lg bg-red-100 border border-red-400">
      <span className="text-sm text-red-700">{message}</span>
    </div>
  );
}

export function SubmitButton({
  submitting,
  disabled,
  label,
  loadingLabel,
}: {
  submitting: boolean;
  disabled?: boolean;
  label: string;
  loadingLabel: string;
}) {
  const isDisabled = submitting || disabled;
  return (
    <Button
      type="submit"
      variant="secondary"
      disabled={isDisabled}
      className={cn("w-full h-14 rounded-full text-base", isDisabled && "opacity-60")}
    >
      {submitting ? loadingLabel : label}
    </Button>
  );
}

export function ResendForm({
  phone,
  submitting,
}: {
  phone: string;
  submitting: boolean;
}) {
  return (
    <Form method="post" className="self-center">
      <input type="hidden" name="intent" value="send" />
      <input type="hidden" name="phone" value={phone} />
      <button
        type="submit"
        className="text-sm text-secondary underline"
        disabled={submitting}
      >
        인증번호 재발송
      </button>
    </Form>
  );
}

interface DigitCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (code: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

export function DigitCodeInput(props: DigitCodeInputProps) {
  function cleanDigits(raw: string): string {
    return raw.replace(/\D/g, '').slice(0, 6);
  }

  function updateValue(next: string) {
    const clean = cleanDigits(next);
    props.onChange(clean);
    if (clean.length === 6) {
      props.onComplete?.(clean);
    }
  }

  return (
    <div class="digit-code-group">
      <input
        class="digit-single-input"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        autocorrect="off"
        autocapitalize="none"
        spellcheck={false}
        pattern="[0-9]{6}"
        maxlength={6}
        placeholder="000000"
        disabled={props.disabled}
        value={props.value}
        aria-label={props.ariaLabel || '6-digit code'}
        onInput={(e) => {
          const clean = cleanDigits(e.currentTarget.value);
          if (e.currentTarget.value !== clean) {
            e.currentTarget.value = clean;
          }
          updateValue(clean);
        }}
        onPaste={(e) => {
          const text = e.clipboardData?.getData('text') || '';
          const digits = cleanDigits(text);
          if (digits) {
            e.preventDefault();
            updateValue(digits);
          }
        }}
      />
    </div>
  );
}

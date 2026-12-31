import { useEffect, useRef, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { InputNumber, type InputNumberProps } from 'antd';
import styles from './spinbox.module.scss';

export type SpinboxVariant = 'arrows' | 'stepper';

export type SpinboxProps = Omit<InputNumberProps<number>, 'variant'> & {
  variant?: SpinboxVariant;
  inputVariant?: InputNumberProps<number>['variant'];
  /**
   * The value can't be typed — it changes only through the up/down arrows, which are always visible.
   * (antd's `readOnly` would also block the arrows, so only the inner `<input>` is made read-only.)
   */
  stepOnly?: boolean;
};

/** Numeric spinbox matching Figma spinbox type A (arrows) & type B (stepper) (4042:25800). */
export default function Spinbox({
  variant = 'arrows',
  inputVariant,
  mode,
  className,
  readOnly,
  stepOnly = false,
  disabled,
  ...props
}: SpinboxProps) {
  const resolvedMode = mode ?? (variant === 'stepper' ? 'spinner' : undefined);
  const { t } = useTranslation();
  const ref = useRef<ComponentRef<typeof InputNumber>>(null);

  // React never sets `readOnly` on the inner input (the prop stays undefined), so setting it on the DOM node persists.
  useEffect(() => {
    const input = ref.current?.nativeElement?.querySelector('input');
    if (input) input.readOnly = stepOnly;
  }, [stepOnly]);

  // antd has no text setting for the names of the arrows. No dependency list: the arrows come and go with `disabled`.
  useEffect(() => {
    const box = ref.current?.nativeElement;
    const name = (action: 'up' | 'down', label: string) =>
      box?.querySelector(`.ant-input-number-action-${action}`)?.setAttribute('aria-label', label);
    name('up', t('common.controls.increaseValue'));
    name('down', t('common.controls.decreaseValue'));
  });

  // antd drops the arrows of a disabled InputNumber; step-only keeps them, so it draws the disabled look itself and
  // blocks clicks/focus instead (the input is read-only anyway).
  const lockedStepOnly = stepOnly && !!disabled;

  return (
    <InputNumber<number>
      {...props}
      ref={ref}
      disabled={lockedStepOnly ? false : disabled}
      tabIndex={lockedStepOnly ? -1 : props.tabIndex}
      aria-disabled={lockedStepOnly || undefined}
      keyboard={lockedStepOnly ? false : props.keyboard}
      // antd focuses the input on any mousedown inside the box — drop that focus so it never looks/acts active.
      onFocus={(event) => {
        if (lockedStepOnly) event.target.blur();
        else props.onFocus?.(event);
      }}
      variant={inputVariant}
      readOnly={readOnly}
      mode={resolvedMode}
      className={[
        styles.root,
        variant === 'stepper' ? styles.stepper : styles.arrows,
        readOnly ? styles.readonly : '',
        stepOnly ? styles.stepOnly : '',
        lockedStepOnly ? styles.stepOnlyDisabled : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}

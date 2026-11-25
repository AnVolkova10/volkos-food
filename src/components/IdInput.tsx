import type { ChangeEvent, CompositionEvent, InputHTMLAttributes } from 'react';
import { toIdentifier } from '@/utils/text';

type IdInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
};

// An id as it is typed (Ángela, 25/11): a space becomes _, capitals go lower case and accents go away, since an id
// takes none of them. The caret stays where it was, also when the change is in the middle of a word, and a letter
// still being composed (an accent typed before its vowel) is left alone until it is done.
export function IdInput({ value, onChange, ...rest }: IdInputProps) {
  const settle = (input: HTMLInputElement) => {
    const next = toIdentifier(input.value);
    if (next !== input.value) {
      const caret = toIdentifier(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
      input.value = next;
      input.setSelectionRange(caret, caret);
    }
    onChange(next);
  };
  return (
    <input
      {...rest}
      value={value}
      autoComplete="off"
      spellCheck={false}
      autoCapitalize="none"
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        if ((event.nativeEvent as InputEvent).isComposing) onChange(event.target.value);
        else settle(event.target);
      }}
      onCompositionEnd={(event: CompositionEvent<HTMLInputElement>) => settle(event.currentTarget)}
    />
  );
}

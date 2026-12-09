import type { ComponentProps } from 'react'
import { buttonClasses, type ButtonVariant } from './buttonStyles.ts'

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
}

export function Button({ variant, className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} data-variant={variant ?? 'primary'} className={`${buttonClasses(variant)} ${className}`} {...props} />
}

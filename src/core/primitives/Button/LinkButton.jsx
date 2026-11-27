import { BASE, SIZES, VARIANTS } from './variants';

/**
 * A link that looks like a Button. Use it where the action is "go to this address", above all for an external
 * page opened in a new tab: a real anchor is never blocked as a pop-up, which a window opened after an await is.
 * `external` opens a new tab with no access back to this page. A disabled one has no address at all, so it can
 * neither be clicked nor opened from the keyboard.
 */
export function LinkButton({
  children,
  href,
  external = false,
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  className = '',
  ...rest
}) {
  const classes = [BASE, SIZES[size] ?? SIZES.md, VARIANTS[variant] ?? VARIANTS.secondary, fullWidth ? 'w-full' : '', className]
    .filter(Boolean)
    .join(' ');
  if (disabled || !href) {
    return (
      <a role="link" aria-disabled="true" className={`${classes} pointer-events-none opacity-50`} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <a href={href} className={classes} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...rest}>
      {children}
    </a>
  );
}

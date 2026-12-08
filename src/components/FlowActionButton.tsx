import { ArrowRight } from 'lucide-react'
import './FlowActionButton.css'

type FlowActionButtonProps = {
  label: string
  variant?: 'slate' | 'blush'
  type?: 'button' | 'submit'
  disabled?: boolean
  onClick?: () => void
  className?: string
}

export default function FlowActionButton({
  label,
  variant = 'slate',
  type = 'button',
  disabled = false,
  onClick,
  className = '',
}: FlowActionButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`mv-flow mv-flow--${variant} ${className}`.trim()}
    >
      <span className="mv-flow-bloom" aria-hidden="true" />
      <ArrowRight className="mv-flow-arrow mv-flow-arrow--in" size={15} strokeWidth={2.1} aria-hidden="true" />
      <span className="mv-flow-label">{label}</span>
      <ArrowRight className="mv-flow-arrow mv-flow-arrow--out" size={15} strokeWidth={2.1} aria-hidden="true" />
    </button>
  )
}

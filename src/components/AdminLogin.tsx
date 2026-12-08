import React, { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import BrandMark from './BrandMark'

type AdminLoginProps = {
  onCancel: () => void
  onCustomer: () => void
  onSuccess: () => void
}

export default function AdminLogin({ onCancel, onCustomer, onSuccess }: AdminLoginProps) {
  const [identifier, setIdentifier] = useState(import.meta.env.DEV ? 'admin' : '')
  const [password, setPassword] = useState(import.meta.env.DEV ? 'admin123' : '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: identifier, password }),
        credentials: 'include',
      })
      if (response.status === 401) throw new Error('Username or password is incorrect.')
      if (response.status === 403) {
        throw new Error(
          'Access was denied (403). Check deployment protection or API access rules, then verify the admin account is configured.',
        )
      }
      if (!response.ok) {
        throw new Error(
          `The sign-in service returned an error (${response.status}). Try again later.`,
        )
      }
      const session = await fetch('/api/auth/me', { credentials: 'include' })
      if (!session.ok) {
        throw new Error(
          'Your credentials were accepted, but the admin session could not be verified.',
        )
      }
      onSuccess()
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Unable to reach the sign-in service. Check your connection and try again.'
          : err instanceof Error
            ? err.message
            : 'Unable to sign in.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-screen">
      <button className="login-back" onClick={onCancel}>
        ← Storefront
      </button>
      <section className="login-panel">
        <div className="login-brand">
          <BrandMark size={34} />
          <b>MONO/VAULT</b>
        </div>
        <div className="login-heading">
          <span>ADMIN ACCESS</span>
          <h1>
            CONTROL
            <br />
            ROOM
          </h1>
          <span className="script-accent">Welcome back</span>
        </div>
        <form onSubmit={submit}>
          <label>
            Admin username or email
            <input
              type="text"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              autoComplete="username"
              placeholder="admin"
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error && <p className="login-error">{error}</p>}
          <button className="login-submit" disabled={loading}>
            {loading ? 'Authenticating...' : 'Enter dashboard'}
            <ArrowRight size={17} />
          </button>
          <button type="button" className="login-alternate" onClick={onCustomer}>
            Need a customer account? Sign in or create one
          </button>
        </form>
      </section>
    </main>
  )
}

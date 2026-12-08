import React, { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Customer } from '../types'
import BrandMark from './BrandMark'

type CustomerAccountProps = {
  customer: Customer | null
  onCancel: () => void
  onAdmin: () => void
  onSuccess: (customer: Customer) => void
  onLogout: () => Promise<void>
}

export default function CustomerAccount({
  customer,
  onCancel,
  onAdmin,
  onSuccess,
  onLogout,
}: CustomerAccountProps) {
  const [registering, setRegistering] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(
        registering ? '/api/auth/customer/register' : '/api/auth/customer/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(
            registering ? { displayName, email, password } : { email, password },
          ),
        },
      )
      if (response.status === 401) throw new Error('Email or password is incorrect.')
      if (response.status === 409) throw new Error('An account with this email already exists.')
      if (response.status === 403) {
        throw new Error('Customer sign-in was blocked (403). Please try again shortly.')
      }
      if (!response.ok) {
        throw new Error(`Account service returned an error (${response.status}). Try again later.`)
      }
      onSuccess((await response.json()) as Customer)
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? 'Unable to reach the account service. Check your connection and try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'Unable to sign in.',
      )
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    setLogoutError('')
    try {
      await onLogout()
    } catch (requestError) {
      setLogoutError(requestError instanceof Error ? requestError.message : 'Could not sign out.')
    }
  }

  return (
    <main className="login-screen">
      <button className="login-back" onClick={onCancel}>
        ← Storefront
      </button>
      <section className="login-panel customer-login-panel">
        <div className="login-brand">
          <BrandMark size={34} />
          <b>MONO/VAULT</b>
        </div>
        {customer ? (
          <div className="account-welcome">
            <div className="login-heading">
              <span>YOUR ACCOUNT</span>
              <h1>WELCOME</h1>
              <span className="script-accent">{customer.displayName}</span>
            </div>
            <p>{customer.email}</p>
            <p>Use your account to sign in and shop. Your basket stays on this device.</p>
            {logoutError && <p className="login-error">{logoutError}</p>}
            <button className="login-submit" onClick={onCancel}>
              Continue shopping <ArrowRight size={17} />
            </button>
            <button className="login-alternate" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <>
            <div className="login-heading">
              <span>CUSTOMER ACCOUNT</span>
              <h1>{registering ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</h1>
              <span className="script-accent">
                {registering ? 'Join the collection' : 'Sign in to your account'}
              </span>
            </div>
            <form onSubmit={submit}>
              {registering && (
                <label>
                  Name
                  <input
                    type="text"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    autoComplete="name"
                    maxLength={100}
                    required
                  />
                </label>
              )}
              <label>
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  minLength={registering ? 8 : undefined}
                  required
                />
              </label>
              {error && (
                <p className="login-error" role="alert">
                  {error}
                </p>
              )}
              <button className="login-submit" disabled={loading}>
                {loading ? 'Please wait...' : registering ? 'Create account' : 'Sign in'}
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="login-alternate"
                onClick={() => {
                  setRegistering((current) => !current)
                  setError('')
                }}
              >
                {registering ? 'Already have an account? Sign in' : 'New here? Create an account'}
              </button>
              <button type="button" className="login-alternate" onClick={onAdmin}>
                Store administrator? Sign in here
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  )
}

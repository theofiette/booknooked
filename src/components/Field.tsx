import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'

// Field
// Inputs: label, the field name shown to the user; htmlFor, the id of the
// input it describes; error, a message shown under the input (optional);
// children, the input itself.
// Output: a labelled form field, stacked vertically.
// Effects: none.
export function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <Wrapper>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </Wrapper>
  )
}

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xs};
`

const Label = styled.label`
  font-size: ${({ theme }) => theme.fontSizes.small};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.error};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

// Input, TextArea, Select
// Inputs: the usual props of <input>, <textarea> and <select>.
// Output: form controls with the theme's neutral look.
// Effects: none besides calling the given handlers.
const controlStyle = css`
  padding: ${({ theme }) => theme.spacing.sm};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.background};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;
`

export const Input = styled.input`
  ${controlStyle}
`

export const TextArea = styled.textarea`
  ${controlStyle}
  min-height: ${({ theme }) => theme.layout.textAreaMinHeight};
  resize: vertical;
`

export const Select = styled.select`
  ${controlStyle}
`

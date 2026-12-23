import styled from 'styled-components'
import { version } from '../../package.json'
import { AppearanceSettings } from '../components/AppearanceSettings'
import { ApiKeySettings } from '../components/ApiKeySettings'
import { BackupSettings } from '../components/BackupSettings'
import { PageTitle } from '../components/PageTitle'

// SettingsPage
// Inputs: none.
// Output: the settings page (#/reglages): the whimsical look, backup (export
// and import), the Google Books key, and the app's version (from package.json) in a small
// line at the bottom of the window.
// Effects: those of its sections (database, file download, localStorage).
export function SettingsPage() {
  return (
    <Page>
      <PageTitle>Réglages</PageTitle>
      <AppearanceSettings />
      <BackupSettings />
      <ApiKeySettings />
      <Version>BookNooked {version}</Version>
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xl};
  min-height: 100%;
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};

  /* The title's own margin is replaced by the gap above. */
  & > h1 {
    margin-bottom: 0;
  }
`

// Pushed to the bottom by the free space above it.
const Version = styled.p`
  margin: auto 0 0;
  color: ${({ theme }) => theme.text.muted};
  font-size: ${({ theme }) => theme.fontSizes.small};
`

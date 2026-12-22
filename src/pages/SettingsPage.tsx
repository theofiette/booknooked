import styled from 'styled-components'
import { version } from '../../package.json'
import { ApiKeySettings } from '../components/ApiKeySettings'
import { BackupSettings } from '../components/BackupSettings'
import { PageTitle } from '../components/PageTitle'
import { SettingsSection, SettingsText } from '../components/SettingsSection'

// SettingsPage
// Inputs: none.
// Output: the settings page (#/reglages): backup (export and import), the
// Google Books key, and the app's version (from package.json).
// Effects: those of its sections (database, file download, localStorage).
export function SettingsPage() {
  return (
    <Page>
      <PageTitle>Réglages</PageTitle>
      <BackupSettings />
      <ApiKeySettings />
      <SettingsSection title="Version">
        <SettingsText>BookNooked {version}</SettingsText>
      </SettingsSection>
    </Page>
  )
}

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.xl};
  max-width: ${({ theme }) => theme.layout.contentMaxWidth};

  /* The title's own margin is replaced by the gap above. */
  & > h1 {
    margin-bottom: 0;
  }
`

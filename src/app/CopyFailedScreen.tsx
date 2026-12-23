import styled, { ThemeProvider } from 'styled-components'
import { Backdrop } from '../components/Backdrop'
import { Button } from '../components/Button'
import { GlobalStyle } from '../theme/GlobalStyle'
import { dialogWindow, serifTitle } from '../theme/mixins'
import { whimsicalTheme } from '../theme/whimsical/theme'

// CopyFailedScreen
// Inputs: onRetry, called on « Réessayer ».
// Output: the screen shown in place of the app when the library could not be
// copied before its upgrade, in the whimsical look, the only one of the V2. It must not read the library: opening its
// database would upgrade it.
// Effects: none besides calling onRetry.
export function CopyFailedScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <ThemeProvider theme={whimsicalTheme}>
      <GlobalStyle />
      <Backdrop />
      <Center>
        <Window role="alert">
          <Title>Mise à jour en attente</Title>
          <Text>
            La copie de sécurité de la bibliothèque n’a pas pu être faite. Rien n’a été modifié : les livres sont
            toujours là.
          </Text>
          <Text>Libérer de l’espace sur l’ordinateur, puis réessayer.</Text>
          <Text>Ne pas supprimer l’appli : la bibliothèque n’existe que dans ce navigateur.</Text>
          <Button type="button" onClick={onRetry}>
            Réessayer
          </Button>
        </Window>
      </Center>
    </ThemeProvider>
  )
}

const Center = styled.main`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: ${({ theme }) => theme.spacing.lg};
`

const Window = styled.div`
  ${dialogWindow}
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing.md};
  max-width: ${({ theme }) => theme.layout.modalMaxWidth};
  padding: ${({ theme }) => theme.spacing.lg};
`

const Title = styled.h1`
  margin: 0;
  ${serifTitle}
  font-size: ${({ theme }) => theme.fontSizes.sectionTitle};
`

const Text = styled.p`
  margin: 0;
`

// Analyse a game from anywhere: paste a PGN (or a Lichess game's link),
// or open a .pgn file, even one holding many games. The game replays on
// the board here, where Stockfish can go over it in the browser, and
// "Analyse on Lichess" sends it to Lichess for a deeper analysis.
import styled from 'styled-components'
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import {
  TbClipboardText,
  TbFileCheck,
  TbFileUpload,
  TbMicroscope,
  TbReplace,
  TbX,
} from 'react-icons/tb'
import useGoogleUser from '../hooks/useGoogleUser'
import useGetUser from '../hooks/useGetUser'
import {
  fetchLichessPgn,
  gamePlatform,
  pastedLink,
  readGames,
  toViewerGame,
} from '../helpers/pgnImport'
import { PageEyebrow } from '../ui/PageHeader'
import Spinner from '../ui/Spinner'
import type { ChangeEvent, DragEvent } from 'react'

const GameViewer = lazy(() => import('../ui/GameViewer'))

// What was last loaded, so a reload (or a trip to another page and back)
// keeps the game. Per tab, and gone when the tab closes.
const STORED_KEY = 'analyse-pgn'
const STORED_INDEX_KEY = 'analyse-game'
// Where the loaded game came from ("my_game.pgn", "Pasted game"...).
const STORED_SOURCE_KEY = 'analyse-source'

// The most games listed from one file; the rest are counted.
const MAX_LISTED = 500
const MAX_FILE_BYTES = 50 * 1024 * 1024

// The Opera Game (Paris, 1858): short, famous, and ends in mate.
const EXAMPLE_PGN = `[Event "Paris"]
[Site "Paris FRA"]
[Date "1858.??.??"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

const CHESS_COM_LINK =
  "Chess.com doesn't let other sites read a game from its link. On " +
  'Chess.com, open the game, press Share, choose PGN and copy it, then ' +
  'paste it here.'

const NOT_A_GAME =
  'No game found there. Paste a game in PGN, the format chess sites ' +
  'export: tags like [White "…"], then the moves, like 1. e4 e5 2. Nf3.'

function readStored(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function store(key: string, value: string) {
  try {
    if (value) sessionStorage.setItem(key, value)
    else sessionStorage.removeItem(key)
  } catch {
    // Too big for storage, or private mode: it just isn't kept.
  }
}

// ── Layout ──────────────────────────────────────────────────────────

const PageWrapper = styled.div<{ $wide?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ $wide }) => ($wide ? '0.85rem' : '1.5rem')};
  width: 100%;
  max-width: ${({ $wide }) => ($wide ? '76rem' : '60rem')};
  margin: 0 auto;
  padding: 0.5rem 2rem 1.5rem;

  @media (max-width: 768px) {
    padding: 0.5rem 0;
    gap: 1rem;
  }
`

const Header = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;

  & > :first-child {
    margin-bottom: 0.25rem;
  }
`

const Title = styled.h1`
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.01em;

  @media (max-width: 768px) {
    font-size: 1.4rem;
  }
`

const Subtitle = styled.p`
  margin: 0;
  max-width: 42rem;
  opacity: 0.65;
`

const Panel = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 16px;
  padding: 1.25rem 1.5rem;

  [data-mantine-color-scheme='light'] & {
    background: rgba(255, 255, 255, 0.5);
    border: 1px solid rgba(0, 0, 0, 0.1);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  }

  @media (max-width: 768px) {
    padding: 1.1rem;
  }
`

const SectionHeading = styled.h2`
  margin: 0;
  font-size: 0.75rem !important;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.55;
`

const PgnBox = styled.textarea`
  width: 100%;
  resize: vertical;
  padding: 0.75rem 0.9rem;
  border: 1.5px solid var(--brand-border-soft, rgba(110, 231, 183, 0.25));
  border-radius: 10px;
  background: light-dark(rgba(255, 255, 255, 0.7), rgba(0, 0, 0, 0.22));
  color: inherit;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85rem;
  line-height: 1.5;

  &:focus {
    outline: none;
    border-color: var(--brand-border);
  }

  &::placeholder {
    opacity: 0.55;
  }
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
`

const ActionButton = styled.button<{ $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  height: 2.5rem;
  padding: 0 1rem;
  border: ${({ $primary }) =>
    $primary ? 'none' : '1.5px solid var(--brand-border)'};
  border-radius: 10px;
  cursor: pointer;
  font: inherit;
  font-size: 0.92rem;
  font-weight: 600;
  background: ${({ $primary }) =>
    $primary ? 'var(--brand-fill)' : 'transparent'};

  && {
    color: ${({ $primary }) => ($primary ? 'var(--on-brand)' : 'inherit')};
  }

  &:hover:not(:disabled),
  &:focus-visible {
    background: ${({ $primary }) =>
      $primary
        ? 'var(--brand-fill-hover)'
        : 'light-dark(rgba(0, 0, 0, 0.06), rgba(255, 255, 255, 0.07))'};
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`

const LinkButton = styled.button`
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;

  && {
    color: light-dark(var(--brand), var(--brand-soft));
  }

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`

// Paste on the left, a file on the right, a big OR between them; stacked
// on phones, with the OR across.
const Choices = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 1.25rem;
  align-items: stretch;

  @media (max-width: 768px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
  }
`

const Choice = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
`

const Or = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  font-size: 1.4rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  opacity: 0.55;

  &::before,
  &::after {
    content: '';
    flex: 1;
    width: 1px;
    background: light-dark(rgba(0, 0, 0, 0.12), rgba(255, 255, 255, 0.12));
  }

  @media (max-width: 768px) {
    flex-direction: row;

    &::before,
    &::after {
      width: auto;
      height: 1px;
    }
  }
`

const DropZone = styled.div<{ $active: boolean }>`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  min-height: 12rem;
  padding: 1.5rem 1rem;
  border-radius: 12px;
  text-align: center;
  border: 2px dashed
    ${({ $active }) =>
      $active
        ? 'var(--brand-border)'
        : 'light-dark(rgba(0, 0, 0, 0.18), rgba(255, 255, 255, 0.16))'};
  background: ${({ $active }) =>
    $active
      ? 'light-dark(rgba(52, 163, 126, 0.1), rgba(110, 231, 183, 0.08))'
      : 'light-dark(rgba(255, 255, 255, 0.4), rgba(0, 0, 0, 0.15))'};
  transition:
    border-color 0.15s ease,
    background 0.15s ease;

  & > svg {
    opacity: ${({ $active }) => ($active ? 1 : 0.55)};
    color: light-dark(var(--brand), var(--brand-soft));
  }
`

const DropText = styled.p`
  margin: 0;
  font-weight: 600;
`

const DropSmall = styled.span`
  font-size: 0.8rem;
  opacity: 0.55;
`

// The game's title, with where it came from and the way to another on
// the right.
const ViewerHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
`

const Source = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.9rem;
  font-size: 0.88rem;

  & > span {
    opacity: 0.75;
  }

  button {
    height: 2.1rem;
    padding: 0 0.8rem;
    font-size: 0.85rem;
  }
`

const LoadedName = styled.span`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  overflow-wrap: anywhere;

  & > svg {
    flex-shrink: 0;
    color: light-dark(var(--brand), var(--brand-soft));
  }

  strong {
    font-weight: 700;
  }
`

const Hint = styled.p`
  margin: 0;
  font-size: 0.82rem;
  opacity: 0.6;
`

const ErrorText = styled.p`
  margin: 0;
  font-size: 0.9rem;

  && {
    color: light-dark(#b91c1c, #fca5a5);
  }
`

const GameList = styled.ol`
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 18rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
`

const GameRow = styled.button<{ $active: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.15rem 1rem;
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 8px;
  text-align: left;
  cursor: pointer;
  font: inherit;
  color: inherit;
  background: ${({ $active }) =>
    $active
      ? 'light-dark(rgba(52, 163, 126, 0.16), rgba(110, 231, 183, 0.12))'
      : 'none'};
  box-shadow: ${({ $active }) =>
    $active ? 'inset 3px 0 0 var(--brand-border)' : 'none'};

  &:hover {
    background: light-dark(rgba(0, 0, 0, 0.05), rgba(255, 255, 255, 0.06));
  }
`

const Players = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
`

const Secondary = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.82rem;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
`

const ResultText = styled.span`
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: right;
`

const ViewerTitle = styled.h2`
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
  overflow-wrap: anywhere;
`

// ── Page ────────────────────────────────────────────────────────────

function Analyse() {
  const { data: googleUser } = useGoogleUser()
  const { data: dbUser } = useGetUser(googleUser?.sub)
  // The board starts from the signed-in player's side when they're in it.
  const ownUsername: string = dbUser?.chessUserId ?? ''

  // The paste box. Starts empty: a loaded game is shown, not its PGN.
  const [text, setText] = useState('')
  const [loaded, setLoaded] = useState(() => readStored(STORED_KEY))
  const [source, setSource] = useState(() => readStored(STORED_SOURCE_KEY))
  // Whether the paste / upload choices are open. Closed once a game is
  // loaded; "Load another game" opens them again.
  const [picking, setPicking] = useState(() => !readStored(STORED_KEY))
  const [selected, setSelected] = useState(
    () => Number(readStored(STORED_INDEX_KEY)) || 0,
  )
  const [error, setError] = useState<string | null>(null)
  const [fetching, setFetching] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const viewer = useRef<HTMLElement>(null)
  // Set by a load, so the viewer is scrolled to once it's shown.
  const scrollToViewer = useRef(false)

  const games = useMemo(() => (loaded ? readGames(loaded) : []), [loaded])
  const current = games.at(selected) ?? games.at(0) ?? null
  const viewerGame = useMemo(
    () => (current ? toViewerGame(current) : null),
    [current],
  )

  useEffect(() => {
    store(STORED_KEY, loaded)
  }, [loaded])

  useEffect(() => {
    store(STORED_INDEX_KEY, selected ? String(selected) : '')
  }, [selected])

  useEffect(() => {
    store(STORED_SOURCE_KEY, source)
  }, [source])

  useEffect(() => {
    if (!scrollToViewer.current || !viewerGame) return
    scrollToViewer.current = false
    viewer.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [viewerGame])

  function showGames(pgn: string, from: string) {
    const found = readGames(pgn)
    if (!found.length) {
      setError(NOT_A_GAME)
      return
    }
    setError(null)
    setLoaded(pgn)
    setSource(from)
    setSelected(0)
    setText('')
    setPicking(false)
    scrollToViewer.current = true
  }

  // `from` names where the game came from, for the line that replaces the
  // choices once it's loaded.
  async function load(input: string, from = 'Pasted game') {
    const value = input.trim()
    if (!value) {
      setError('Paste a game first, or open a .pgn file.')
      return
    }
    const link = pastedLink(value)
    if (link?.kind === 'chess.com') {
      setError(CHESS_COM_LINK)
      return
    }
    if (link?.kind === 'lichess') {
      setFetching(true)
      setError(null)
      try {
        const pgn = await fetchLichessPgn(link.id)
        showGames(pgn, 'Lichess game')
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Couldn't reach Lichess.",
        )
      } finally {
        setFetching(false)
      }
      return
    }
    showGames(value, from)
  }

  async function openFile(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      setError('That file is too big to open here (over 50 MB).')
      return
    }
    try {
      // The file's games are shown, not poured into the paste box.
      await load(await file.text(), file.name)
    } catch {
      setError("That file couldn't be read.")
    }
  }

  function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    void openFile(event.target.files?.[0])
    // Lets the same file be chosen again after an edit.
    event.target.value = ''
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    void openFile(event.dataTransfer.files[0])
  }

  function openChoices() {
    setText('')
    setError(null)
    setPicking(true)
  }

  const listed = games.slice(0, MAX_LISTED)
  const currentIndex = current ? games.indexOf(current) : -1

  return (
    <PageWrapper $wide={!picking && !!loaded}>
      <Header>
        <PageEyebrow icon={TbMicroscope} section="Analyse" />
        {/* With a game on the board the board gets the room; the intro is
            for choosing one. */}
        {(picking || !loaded) && (
          <>
            <Title>Analyse a game</Title>
            <Subtitle>
              Paste a game from any site, or open a .pgn file, to replay it and
              find the mistakes and best moves.
            </Subtitle>
          </>
        )}
      </Header>

      {(picking || !loaded) && (
        <Panel aria-label="Import a game">
          <Choices>
            {/* Paste */}
            <Choice>
              <SectionHeading as="label" htmlFor="analyse-pgn">
                Paste PGN
              </SectionHeading>
              <PgnBox
                id="analyse-pgn"
                rows={8}
                value={text}
                spellCheck={false}
                placeholder={
                  '[White "Player one"]\n[Black "Player two"]\n\n1. e4 e5 2. Nf3 Nc6 …\n\nOr a Lichess game link.'
                }
                onChange={(event) => setText(event.target.value)}
                onPaste={(event) => {
                  // Pasting into an empty box loads the game straight away.
                  if (text.trim()) return
                  const pasted = event.clipboardData.getData('text')
                  if (!pasted.trim()) return
                  event.preventDefault()
                  setText(pasted)
                  void load(pasted)
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    (event.metaKey || event.ctrlKey)
                  ) {
                    event.preventDefault()
                    void load(text)
                  }
                }}
              />
              <Actions>
                <ActionButton
                  $primary
                  type="button"
                  disabled={fetching}
                  onClick={() => void load(text)}
                >
                  <TbClipboardText size={17} aria-hidden />
                  {fetching ? 'Fetching from Lichess…' : 'Show game'}
                </ActionButton>
                {text ? (
                  <ActionButton type="button" onClick={() => setText('')}>
                    <TbX size={17} aria-hidden />
                    Clear
                  </ActionButton>
                ) : (
                  <LinkButton
                    type="button"
                    onClick={() => void load(EXAMPLE_PGN, 'Example game')}
                  >
                    Try an example
                  </LinkButton>
                )}
              </Actions>
            </Choice>

            <Or aria-hidden>OR</Or>

            {/* A file: dropped, or picked with the button */}
            <Choice>
              <SectionHeading>Upload a file</SectionHeading>
              <DropZone
                $active={dragging}
                onDragOver={(event) => {
                  if (!event.dataTransfer.types.includes('Files')) return
                  event.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={(event) => {
                  if (
                    !event.currentTarget.contains(event.relatedTarget as Node)
                  )
                    setDragging(false)
                }}
                onDrop={onDrop}
              >
                <TbFileUpload size={36} aria-hidden />
                <DropText>
                  {dragging ? 'Drop it here' : 'Drag and drop a .pgn file here'}
                </DropText>
                <DropSmall>or</DropSmall>
                <ActionButton
                  type="button"
                  onClick={() => fileInput.current?.click()}
                >
                  <TbFileUpload size={17} aria-hidden />
                  Upload file
                </ActionButton>
                <DropSmall>Files with many games work too.</DropSmall>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".pgn,.txt,application/x-chess-pgn,application/vnd.chess-pgn,text/plain"
                  hidden
                  onChange={onFileChosen}
                />
              </DropZone>
            </Choice>
          </Choices>

          {error && <ErrorText role="alert">{error}</ErrorText>}
          {loaded && (
            <LinkButton type="button" onClick={() => setPicking(false)}>
              Keep {source || 'the current game'}
            </LinkButton>
          )}
          <Hint>
            Analysing here keeps the game on your device. Analysing on Lichess
            uploads it there, where anyone with its link can see it. Games from
            Lichess open as they are.
          </Hint>
        </Panel>
      )}

      {games.length > 1 && (
        <Panel aria-label="Games in this file">
          <SectionHeading>
            {games.length.toLocaleString()} games
            {games.length > MAX_LISTED && ` · showing the first ${MAX_LISTED}`}
          </SectionHeading>
          <GameList>
            {listed.map((game, index) => {
              const active = index === currentIndex
              const details = [
                game.date,
                game.event,
                game.moveCount
                  ? `${game.moveCount} move${game.moveCount === 1 ? '' : 's'}`
                  : null,
              ].filter(Boolean)
              return (
                <li key={index}>
                  <GameRow
                    type="button"
                    $active={active}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => {
                      setSelected(index)
                      scrollToViewer.current = true
                    }}
                  >
                    <Players>
                      {game.white} vs {game.black}
                    </Players>
                    <ResultText>{game.result}</ResultText>
                    <Secondary>{details.join(' · ')}</Secondary>
                  </GameRow>
                </li>
              )
            })}
          </GameList>
        </Panel>
      )}

      {viewerGame && current && (
        <Panel ref={viewer} aria-label="Game" style={{ scrollMarginTop: 16 }}>
          <ViewerHead>
            <ViewerTitle>
              {current.white} vs {current.black}
            </ViewerTitle>
            {!picking && (
              <Source>
                <LoadedName>
                  <TbFileCheck size={17} aria-hidden />
                  <span>
                    {source || 'Game'}
                    {games.length > 1 &&
                      ` · ${games.length.toLocaleString()} games`}
                  </span>
                </LoadedName>
                <ActionButton type="button" onClick={openChoices}>
                  <TbReplace size={16} aria-hidden />
                  Load another game
                </ActionButton>
              </Source>
            )}
          </ViewerHead>
          <Suspense fallback={<Spinner />}>
            {/* Keyed so a different game starts from its first move. */}
            <GameViewer
              key={`${currentIndex}:${loaded.length}`}
              game={viewerGame}
              username={ownUsername}
              platform={gamePlatform(current.headers)}
              large
            />
          </Suspense>
        </Panel>
      )}
    </PageWrapper>
  )
}

export default Analyse

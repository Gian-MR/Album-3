import {createRoot} from 'react-dom/client'
import './styles.css'
import {Viewer} from './viewer/Viewer'
import {sampleAlbum} from './album/sample'

createRoot(document.getElementById('root')!).render(<Viewer album={sampleAlbum()}/>)

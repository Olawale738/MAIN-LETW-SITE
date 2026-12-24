import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'

/** The photos on /services/alter-sound that the church can change in Admin,
 *  Alter Sound, Photos. Saved under the ministry-content key 'alter-sound-page'. */
export interface AlterSoundPhotos { hero?: PagePhoto; choir?: PagePhoto }

export const CHOIR_PHOTO: FirstPhoto = {
    src: '/alter-sound/choir.webp', small: '/alter-sound/choir-small.webp', alt: 'A choir in robes singing with their conductor',
}

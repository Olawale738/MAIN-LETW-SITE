/** A photo the church can change from the dashboard. */
export interface PagePhoto {
    /** An uploaded picture's id. Empty shows the photo the page started with. */
    photo?: string
    photo_alt?: string
    /** Which part of the photo shows, in percent, and how close it is. */
    photo_x?: number
    photo_y?: number
    photo_zoom?: number
}

export const NO_PHOTO: PagePhoto = { photo: undefined, photo_alt: undefined, photo_x: undefined, photo_y: undefined, photo_zoom: undefined }

/** The photo a page starts with. `small` is for phones. */
export interface FirstPhoto { src: string; small?: string; alt: string }

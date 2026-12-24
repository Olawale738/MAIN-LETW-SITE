/** Gets a photo ready to upload: the right way up, small enough to open fast,
 *  and without the hidden details (such as where it was taken) phones add. */
export async function webPhoto(file: File, longest = 1800): Promise<File> {
    const url = URL.createObjectURL(file)
    try {
        const img = new Image()
        img.src = url
        await img.decode().catch(() => {
            throw new Error('This file could not be opened as a photo. Please choose a JPG or PNG.')
        })

        const scale = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.naturalWidth * scale)
        canvas.height = Math.round(img.naturalHeight * scale)
        const ctx = canvas.getContext('2d')!
        ctx.imageSmoothingQuality = 'high'
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

        const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.88))
        if (!blob) throw new Error('This photo could not be prepared. Please try another one.')
        return new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' })
    } finally {
        URL.revokeObjectURL(url)
    }
}

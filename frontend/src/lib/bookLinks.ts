/** Books whose link in Admin opens a payment page instead of the book, and where
 *  the book itself opens. Saving a different link in Admin puts Admin back in charge. */
const BOOKS = [
  {
    was: 'https://www.everand.com/checkout/available-plans?doc_id=970908092',
    url: 'https://www.kobo.com/ebook/the-biblical-science-of-light-and-sound-in-creation',
    about: 'A book by Olawale Sanni, on Kobo',
  },
]

export const bookAt = (url?: string) => BOOKS.find(book => book.was === url?.trim())

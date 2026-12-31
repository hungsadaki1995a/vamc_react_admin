// Constants of Banner Management (VPA07060101 / VPA070601P01).

/** One call loads every banner (the list has no pager). */
export const BANNER_LIST_SIZE = 50;

/** Only the home banner supports reordering. */
export const BANNER_HOME_POSITION = 'MAIN_TOP';

export const BANNER_TITLE_MAX = 50;

/** Image rule: JPG / PNG, at most 10MB. */
export const BANNER_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png'];
export const BANNER_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

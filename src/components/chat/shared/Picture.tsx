import React from 'react';

import { defaultComponents } from 'streamdown';
import type { ExtraProps } from 'streamdown';

import { isOwnPicture } from '@/utils/pictures';

type PictureProps = React.JSX.IntrinsicElements['img'] & ExtraProps;

const DefaultPicture = defaultComponents.img;

/**
 * A picture in a model's reply.
 *
 * The browser asks for a picture as soon as it is shown, so text planted in a
 * document could make the model send the chat to another site in its address.
 * Only our own pictures load; any other is a link that names its site.
 */
const Picture: React.FC<PictureProps> = props => {
  const { src, alt } = props;
  if (typeof src !== 'string' || !src) return <>{alt}</>;
  if (isOwnPicture(src)) return <DefaultPicture {...props} />;
  const site = URL.canParse(src) ? new URL(src).hostname : src;
  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className="text-inherit underline underline-offset-2"
    >
      {alt ? `${alt} (picture on ${site})` : `Picture on ${site}`}
    </a>
  );
};

export default Picture;

import { TextColor, TextStyle, TextView } from '@wearables-ui-toolkit/mrbd'

/**
 * @param {{
 *   children: import('react').ReactNode,
 *   style?: typeof TextStyle[keyof typeof TextStyle],
 *   color?: typeof TextColor[keyof typeof TextColor],
 *   as?: import('react').ElementType
 * }} props
 */
export default function Text({ children, style = TextStyle.BODY2, color = TextColor.PRIMARY, as = 'p' }) {
  return <TextView as={as} textStyle={style} textColor={color}>{children}</TextView>
}

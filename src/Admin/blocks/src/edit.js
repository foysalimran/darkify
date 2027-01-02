import { __ } from '@wordpress/i18n';
import {
	useBlockProps,
	InspectorControls,
	BlockControls,
	AlignmentControl,
} from '@wordpress/block-editor';
import {
	PanelBody,
	SelectControl,
	ColorPalette,
	RangeControl,
	Dropdown,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import ServerSideRender from '@wordpress/server-side-render'; // Displays the PHP output in editor
import './editor.scss';
import previewIcon from '../../../Admin/assets/images/darkify-icon.svg';

/** Every switch style, in the order the preview grid shows them. */
const SWITCH_STYLES = [
	{ label: 'Classic', value: 'classic' },
	{ label: 'Expand', value: 'expand' },
	{ label: 'Inner Moon', value: 'inner-moon' },
	{ label: 'Within', value: 'within' },
	{ label: 'Orbit', value: 'orbit' },
	{ label: 'Light / Dark / Auto', value: 'modes' },
	{ label: 'Around', value: 'around' },
	{ label: 'Dark Side', value: 'dark-side' },
	{ label: 'Horizon', value: 'horizon' },
	{ label: 'Eclipse', value: 'eclipse' },
	{ label: 'Lightbulb', value: 'lightbulb' },
	{ label: 'Dark Inner', value: 'dark-inner' },
	{ label: 'Half Sun', value: 'half-sun' },
	{ label: 'Simple', value: 'simple' },
	{ label: 'Duality', value: 'duality' },
	{ label: 'Dual', value: 'dual' },
	{ label: 'Shift', value: 'shift' },
];

const SIZE_OPTIONS = [
	{ label: 'XS', value: '0.6' },
	{ label: 'S', value: '0.8' },
	{ label: 'M', value: '1.0' },
	{ label: 'L', value: '1.2' },
	{ label: 'XL', value: '1.4' },
	{ label: 'XXL', value: '1.6' },
	{ label: 'Custom', value: 'custom' },
];

/** Styles whose artwork carries no separate icon to colour. */
const STYLES_WITHOUT_ICON = ['duality', 'shift', 'dual'];
/** Styles that render words ("Dark"/"Light") instead of an icon. */
const STYLES_WITH_TEXT = ['dual'];

/**
 * How many of the styles above this build may actually select.
 *
 * Supplied by PHP (`unlocked_styles`), so the free/Pro boundary lives in one
 * server-side place: the free plugin sends its allowance, Pro sends 0 meaning
 * "no limit". Previously the free build locked cards by grid position in CSS,
 * which stopped a mouse click but left the styles reachable by keyboard — and
 * silently re-mapped which styles were Pro if the list order ever changed.
 *
 * Anything unparseable is treated as unlimited rather than as zero: a missing
 * value must not lock a paying customer out of every style.
 */
const unlockedStyleCount = (() => {
	const raw = Number(
		typeof darkify !== 'undefined' ? darkify.unlocked_styles : 0
	);
	return Number.isFinite(raw) && raw > 0 ? raw : SWITCH_STYLES.length;
})();

const STYLE_OPTIONS = SWITCH_STYLES.map((opt, index) => ({
	...opt,
	locked: index >= unlockedStyleCount,
}));

/** Selected-state tick. Rendered always; revealed by CSS on the chosen card. */
const CheckMark = () => (
	<svg
		className="darkify-style-card__check"
		viewBox="0 0 20 20"
		aria-hidden="true"
		focusable="false"
	>
		<circle cx="10" cy="10" r="10" />
		<path
			d="M5.6 10.3l2.7 2.7 6.1-6.1"
			fill="none"
			strokeWidth="2.2"
			strokeLinecap="round"
			strokeLinejoin="round"
		/>
	</svg>
);

/**
 * The switch style picker: a three-column grid of preview cards.
 *
 * A real `radiogroup` rather than clickable `div`s — the previous markup could
 * not be reached by keyboard at all and announced nothing to a screen reader.
 * Arrow keys move between cards, which is what a radio group is expected to do,
 * and only the selected card stays in the tab order.
 */
const StyleGrid = ({ options, value, onChange }) => {
	const baseUrl = `${darkify.dir_url}src/Admin/assets/images/`;

	// Arrow keys walk the selectable styles only, so a locked card can never be
	// reached — the mouse is blocked by the click handler, and this is the other
	// half of the same rule.
	const selectable = options.filter((opt) => !opt.locked);
	const currentIndex = Math.max(
		0,
		selectable.findIndex((opt) => opt.value === value)
	);

	// Which card holds the group's single tab stop. Normally the selected one,
	// but a site that saved a Pro style and then dropped to the free plugin
	// renders a card that is selected *and* locked — and a locked card is never
	// tabbable, which would leave the whole group unreachable by keyboard. The
	// first selectable card takes the tab stop in that case.
	const selectedIsUsable = selectable.some((opt) => opt.value === value);
	const tabStopValue = selectedIsUsable
		? value
		: selectable[0]?.value;

	const moveBy = (event, delta) => {
		if (selectable.length === 0) {
			return;
		}
		event.preventDefault();
		const next =
			(currentIndex + delta + selectable.length) % selectable.length;
		const nextValue = selectable[next].value;
		onChange(nextValue);
		// Follow the selection with focus, the way a radio group does.
		const group = event.currentTarget.parentElement;
		const card = group?.querySelector(
			`[data-darkify-style="${nextValue}"]`
		);
		if (card && typeof card.focus === 'function') {
			card.focus();
		}
	};

	return (
		<div
			className="darkify-style-grid"
			role="radiogroup"
			aria-label={__('Switch style', 'darkify')}
		>
			{options.map((opt) => {
				const isSelected = value === opt.value;
				const classes = [
					'darkify-style-card',
					isSelected ? 'is-selected' : '',
					opt.locked ? 'is-locked' : '',
				]
					.filter(Boolean)
					.join(' ');

				return (
					<button
						type="button"
						key={opt.value}
						data-darkify-style={opt.value}
						role="radio"
						aria-checked={isSelected}
						aria-disabled={opt.locked || undefined}
						// A locked card is skipped by the keyboard entirely, and
						// of the rest exactly one holds the tab stop — which is
						// how a radio group behaves.
						tabIndex={
							!opt.locked && opt.value === tabStopValue ? 0 : -1
						}
						className={classes}
						title={
							opt.locked
								? `${opt.label} — ${__(
										'available in Darkify Pro',
										'darkify'
								  )}`
								: opt.label
						}
						onClick={() => {
							if (opt.locked) {
								return;
							}
							onChange(opt.value);
						}}
						onKeyDown={(event) => {
							if (
								event.key === 'ArrowRight' ||
								event.key === 'ArrowDown'
							) {
								moveBy(event, 1);
							} else if (
								event.key === 'ArrowLeft' ||
								event.key === 'ArrowUp'
							) {
								moveBy(event, -1);
							}
						}}
					>
						<span className="darkify-style-card__preview">
							<img
								src={`${baseUrl}${opt.value}.svg`}
								alt=""
								loading="lazy"
								decoding="async"
							/>
						</span>
						<span className="darkify-style-card__label">
							{opt.label}
						</span>
						<CheckMark />
						{opt.locked && (
							<span className="darkify-style-card__pro">
								{__('Pro', 'darkify')}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
};

/**
 * Label on the left, control on the right — the shape every simple setting in
 * this panel uses, so the eye can run down one column of labels and one column
 * of values instead of reading a stack of full-width blocks.
 */
const FieldRow = ({ label, help, children, stacked = false }) => (
	<div
		className={`darkify-row${stacked ? ' darkify-row--stacked' : ''}`}
	>
		<div className="darkify-row__text">
			<span className="darkify-row__label">{label}</span>
			{help && <span className="darkify-row__help">{help}</span>}
		</div>
		<div className="darkify-row__control">{children}</div>
	</div>
);

/**
 * One colour setting: the same label/value row as everything else, with the
 * swatch as the affordance and the palette in a popover.
 *
 * The panel previously rendered a full `ColorPalette` — swatch wall, custom
 * picker and Clear link — inline for every one of its eight colours, which is
 * what made the sidebar thousands of pixels long and buried the settings
 * between them. The palette itself is unchanged, so the colours on offer and
 * the values written are exactly as before; it is only reached on demand.
 */
const ColorRow = ({ label, value, onChange }) => (
	<Dropdown
		className="darkify-color-row"
		contentClassName="darkify-color-popover"
		popoverProps={{ placement: 'left-start', offset: 12 }}
		renderToggle={({ isOpen, onToggle }) => (
			<button
				type="button"
				className="darkify-color-row__toggle"
				onClick={onToggle}
				aria-expanded={isOpen}
			>
				<span className="darkify-row__label">{label}</span>
				<span className="darkify-color-row__value">
					<span className="darkify-color-row__hex">
						{value
							? value.toUpperCase()
							: __('Default', 'darkify')}
					</span>
					<span
						className={`darkify-color-row__swatch${
							value ? '' : ' is-empty'
						}`}
						style={value ? { background: value } : undefined}
					/>
				</span>
			</button>
		)}
		renderContent={() => (
			<div className="darkify-color-popover__inner">
				<span className="darkify-color-popover__title">{label}</span>
				<ColorPalette value={value} onChange={onChange} clearable />
			</div>
		)}
	/>
);

export default function Edit({ attributes, setAttributes }) {
	const {
		style,
		size,
		custom_size,
		switch_bg_light,
		switch_bg_dark,
		light_icon_color,
		dark_icon_color,
		light_text_color,
		dark_text_color,
		border_width,
		border_light_color,
		border_dark_color,
		border_radius,
		alignment,
		preview,
	} = attributes;
	const blockProps = useBlockProps();

	// Which half of each light/dark colour pair the Colors panel is editing.
	// The pairs are the same eight attributes as before; showing one mode at a
	// time keeps the two values for a given part from being read as unrelated
	// settings, and matches how the switch is actually thought about.
	const [colorMode, setColorMode] = useState('light');
	const isLight = colorMode === 'light';

	if (preview) {
		return (
			<div {...blockProps}>
				<img
					src={`${previewIcon}`}
					alt="Dark Mode Switcher"
					style={{ width: '100%', height: 'auto' }}
				/>
			</div>
		);
	}

	const showIconColor = !STYLES_WITHOUT_ICON.includes(style);
	const showTextColor = STYLES_WITH_TEXT.includes(style);

	return (
		<div {...blockProps}>
			<BlockControls group="block">
				<AlignmentControl
					value={alignment}
					onChange={(nextAlign) => {
						setAttributes({ alignment: nextAlign });
					}}
				/>
			</BlockControls>
			<InspectorControls>
				<PanelBody
					title={__('Switch Style', 'darkify')}
					initialOpen={true}
				>
					<div className="darkify-panel">
						<StyleGrid
							value={style}
							options={STYLE_OPTIONS}
							onChange={(val) => setAttributes({ style: val })}
						/>
					</div>
				</PanelBody>

				<PanelBody
					title={__('Size & Shape', 'darkify')}
					initialOpen={true}
				>
					<div className="darkify-panel">
						<FieldRow label={__('Switch Size', 'darkify')}>
							<SelectControl
								value={size}
								options={SIZE_OPTIONS}
								onChange={(val) =>
									setAttributes({ size: val })
								}
								label={__('Switch Size', 'darkify')}
								hideLabelFromVision
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						</FieldRow>

						{size === 'custom' && (
							<FieldRow
								label={__('Custom Size', 'darkify')}
								// The value is divided by 100 into
								// `--darkify-switch-scale`, so 100 is the
								// switch's natural size — not a pixel measure.
								help={__('% of default size', 'darkify')}
								stacked
							>
								<RangeControl
									value={custom_size}
									onChange={(val) =>
										setAttributes({ custom_size: val })
									}
									min={40}
									max={300}
									label={__('Custom Size', 'darkify')}
									hideLabelFromVision
									__nextHasNoMarginBottom
									__next40pxDefaultSize
								/>
							</FieldRow>
						)}

						<FieldRow
							label={__('Border Width', 'darkify')}
							stacked
						>
							<RangeControl
								value={border_width}
								onChange={(val) =>
									setAttributes({ border_width: val })
								}
								min={0}
								max={20}
								label={__('Border Width', 'darkify')}
								hideLabelFromVision
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						</FieldRow>

						<FieldRow
							label={__('Border Radius', 'darkify')}
							stacked
						>
							<RangeControl
								value={border_radius}
								onChange={(val) =>
									setAttributes({ border_radius: val })
								}
								min={0}
								max={100}
								label={__('Border Radius', 'darkify')}
								hideLabelFromVision
								__nextHasNoMarginBottom
								__next40pxDefaultSize
							/>
						</FieldRow>
					</div>
				</PanelBody>

				<PanelBody title={__('Colors', 'darkify')} initialOpen={true}>
					<div className="darkify-panel">
						{/* Which mode's colours are on screen. Both halves of
						    every pair remain editable; this only chooses which
						    half is shown.

						    Plain buttons in a container this stylesheet owns,
						    rather than WP's ButtonGroup: a segmented control
						    needs the selected segment to read as a raised tab
						    inside a track, and fighting the framework button's
						    own borders and variants to get there breaks
						    differently across WordPress versions. A `tablist`
						    is also the accurate role — these switch which set
						    of controls is displayed. */}
						<div
							className="darkify-mode-switch"
							role="tablist"
							aria-label={__('Color mode', 'darkify')}
						>
							<button
								type="button"
								role="tab"
								aria-selected={isLight}
								className={`darkify-mode-switch__btn${
									isLight ? ' is-active' : ''
								}`}
								onClick={() => setColorMode('light')}
							>
								{__('Light Mode', 'darkify')}
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={!isLight}
								className={`darkify-mode-switch__btn${
									!isLight ? ' is-active' : ''
								}`}
								onClick={() => setColorMode('dark')}
							>
								{__('Dark Mode', 'darkify')}
							</button>
						</div>

						<div className="darkify-color-list">
							<ColorRow
								label={__('Background', 'darkify')}
								value={
									isLight ? switch_bg_light : switch_bg_dark
								}
								onChange={(val) =>
									setAttributes(
										isLight
											? { switch_bg_light: val }
											: { switch_bg_dark: val }
									)
								}
							/>

							{showIconColor && (
								<ColorRow
									label={__('Icon', 'darkify')}
									value={
										isLight
											? light_icon_color
											: dark_icon_color
									}
									onChange={(val) =>
										setAttributes(
											isLight
												? { light_icon_color: val }
												: { dark_icon_color: val }
										)
									}
								/>
							)}

							{showTextColor && (
								<ColorRow
									label={__('Text', 'darkify')}
									value={
										isLight
											? light_text_color
											: dark_text_color
									}
									onChange={(val) =>
										setAttributes(
											isLight
												? { light_text_color: val }
												: { dark_text_color: val }
										)
									}
								/>
							)}

							<ColorRow
								label={__('Border', 'darkify')}
								value={
									isLight
										? border_light_color
										: border_dark_color
								}
								onChange={(val) =>
									setAttributes(
										isLight
											? { border_light_color: val }
											: { border_dark_color: val }
									)
								}
							/>
						</div>
					</div>
				</PanelBody>
			</InspectorControls>

			{/* This renders the actual PHP shortcode output inside the editor */}
			<ServerSideRender
				block="darkify/switcher"
				attributes={attributes}
			/>
		</div>
	);
}

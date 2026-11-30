// null keeps the original default_markdown.md loading behavior.
const list = "1. 知識獲取篇\n2. 文獻探索篇\n3. 語意分析篇\n4. 學術倫理篇";
export const MARKDOWN_DEMOS = {
    markdown: null,
    smartArtBasic: "::: smartart\n" + list,
    smartArtColor: '::: smartart {"color": "green"}\n' + list + '\n:::\n\n::: smartart {"color": {"palette": "purple", "reverse": true}}\n' + list,
    smartArtWidth: '::: smartart {"width": 0.6}\n' + list,
    smartArtCombined: '::: smartart {"color": "green", "width": 0.6}\n' + list,
    smartArtColumn: '::: smartart:column {"color": "orange", "width": 0.8}\n1. 計畫\n2. 執行\n3. 檢核'
};

// null keeps the original default_markdown.md loading behavior.
const list = "1. 知識獲取篇\n2. 文獻探索篇\n3. 語意分析篇\n4. 學術倫理篇";
export const MARKDOWN_DEMOS = {
    markdown: null,
    smartArtBasic: "::: smartart\n" + list,
    smartArtColor: '::: smartart {"color": "green"}\n' + list + '\n:::\n\n::: smartart {"color": {"palette": "purple", "reverse": true}}\n' + list,
    smartArtWidth: '::: smartart {"width": 0.6}\n' + list,
    smartArtCombined: '::: smartart {"color": "green", "width": 0.6}\n' + list,
    smartArtAspect: '# 迎戰 AI 時代\n\n::: layout 目錄\n::: smartart {"color":"blue","aspectRatio":"4:3","width":"90%","height":"70%"}\n' + list,
    smartArtHeight: '::: smartart {"aspectRatio":"16:9","width":0.8,"height":0.5}\n' + list,
    smartArtColumn: '::: smartart:column {"color": "orange", "width": 0.8}\n1. 計畫\n2. 執行\n3. 檢核'
};

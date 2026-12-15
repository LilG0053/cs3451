#version 330 core

uniform samplerCube skybox;
in vec3 vtx_model_position;
out vec4 frag_color;

void main()
{
    // skybox is surounding the NDC cube, so we can use the vertex position as the direction
    vec3 color = texture(skybox, vtx_model_position).rgb;

    // boost saturation
    const float saturation = 3;   
    float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = clamp(mix(vec3(gray), color, saturation), 0.0, 1.0);

    frag_color = vec4(color, 1.0);
}
